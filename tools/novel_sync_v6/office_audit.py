"""Independent read-only Office package and representation audit (Python stdlib)."""
import argparse
import collections
import difflib
import hashlib
import json
import posixpath
import re
import zipfile
from pathlib import Path
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree as ET

W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
REL = '{http://schemas.openxmlformats.org/package/2006/relationships}'
CT = '{http://schemas.openxmlformats.org/package/2006/content-types}'
MAX_RAW = 20 * 1024 * 1024
MAX_EXPANDED = 100 * 1024 * 1024


def digest(data):
    return hashlib.sha256(data).hexdigest()


def units(text):
    return len(text.encode('utf-16-le')) // 2


def audit(path):
    path = Path(path)
    if path.stat().st_size > MAX_RAW:
        raise ValueError('raw package limit')
    raw = path.read_bytes()
    with zipfile.ZipFile(path) as z:
        infos = z.infolist()
        names = [i.filename for i in infos if not i.is_dir()]
        if len(infos) > 10000 or sum(i.file_size for i in infos) > MAX_EXPANDED:
            raise ValueError('expanded package limit')
        if len(set(names)) != len(names) or any(not n or n.startswith('/') or '\\' in n or any(p in ('', '.', '..') for p in n.split('/')) for n in names):
            raise ValueError('ambiguous or unsafe ZIP member')
        if any(i.flag_bits & 1 for i in infos):
            raise ValueError('encrypted package')
        if z.testzip() is not None:
            raise ValueError('ZIP CRC failure')
        members = set(names)
        if not {'[Content_Types].xml', '_rels/.rels'} <= members:
            raise ValueError('missing OPC roots')
        xml = {}
        for n in names:
            if n.endswith(('.xml', '.rels')):
                data = z.read(n)
                # Reject DTDs regardless of UTF-8/UTF-16 NUL padding.
                if re.search(br'<!\s*(DOCTYPE|ENTITY)', data.replace(b'\x00', b''), re.I):
                    raise ValueError('XML declaration not supported')
                xml[n] = ET.fromstring(data)
        types = xml['[Content_Types].xml']
        if types.tag != CT + 'Types':
            raise ValueError('invalid content type root')
        overrides, defaults = {}, {}
        for e in types:
            if e.tag == CT + 'Override':
                n = unquote(e.attrib['PartName']).lstrip('/')
                if n in overrides or n not in members:
                    raise ValueError('invalid content type override')
                overrides[n] = e.attrib['ContentType']
            elif e.tag == CT + 'Default':
                ext = e.attrib['Extension'].lower()
                if ext in defaults:
                    raise ValueError('duplicate content type default')
                defaults[ext] = e.attrib['ContentType']
        missing_types = [n for n in names if n != '[Content_Types].xml' and n not in overrides and n.rsplit('.', 1)[-1].lower() not in defaults]
        internal, external, unresolved, main = 0, 0, [], []
        for n, root in xml.items():
            if not n.endswith('.rels'):
                continue
            if root.tag != REL + 'Relationships':
                raise ValueError('invalid relationship root')
            if n == '_rels/.rels':
                base = ''
            else:
                directory, leaf = posixpath.split(n)
                if posixpath.basename(directory) != '_rels':
                    raise ValueError('invalid relationship path')
                base = posixpath.dirname(directory)
                if posixpath.join(base, leaf[:-5]) not in members:
                    raise ValueError('relationship owner missing')
            ids = set()
            for e in root:
                if e.tag != REL + 'Relationship' or e.attrib['Id'] in ids:
                    raise ValueError('duplicate or invalid relationship')
                ids.add(e.attrib['Id'])
                if e.attrib.get('TargetMode') == 'External':
                    external += 1
                    continue
                internal += 1
                target = urlsplit(e.attrib['Target'])
                target_path = unquote(target.path)
                resolved = posixpath.normpath(target_path.lstrip('/') if target_path.startswith('/') else posixpath.join(base, target_path))
                if target.scheme or target.netloc or '\\' in resolved or resolved.startswith('../') or resolved not in members:
                    unresolved.append({'relationship_part': n, 'id': e.attrib['Id']})
                if n == '_rels/.rels' and e.attrib['Type'].endswith('/officeDocument'):
                    main.append(resolved)
        if len(main) != 1 or main[0] not in xml:
            raise ValueError('main Office document missing or ambiguous')
        kind = {'word/document.xml': 'DOCX', 'xl/workbook.xml': 'XLSX', 'ppt/presentation.xml': 'PPTX'}.get(main[0], 'OTHER_OFFICE')
        text = None
        summary = {}
        if kind == 'DOCX':
            root = xml[main[0]]
            if root.tag != W + 'document':
                raise ValueError('invalid Word document root')
            paras = list(root.iter(W + 'p'))
            text = '\n'.join(''.join((e.text or '') if e.tag == W + 't' else '\t' if e.tag == W + 'tab' else '\n' if e.tag in (W + 'br', W + 'cr') else '' for e in p.iter()) for p in paras) + '\n'
            summary = {'paragraphs': len(paras), 'text_utf16': units(text), 'paragraph_styles': dict(collections.Counter(e.get(W + 'val') for e in root.iter(W + 'pStyle'))), 'tables': len(list(root.iter(W + 'tbl'))), 'drawings': len(list(root.iter(W + 'drawing'))), 'extra_text_parts': [n for n in xml if re.fullmatch(r'word/(header\d+|footer\d+|footnotes|endnotes|comments)\.xml', n)], 'tracked_change_elements': sum(len(list(root.iter(W + k))) for k in ('ins', 'del', 'moveFrom', 'moveTo'))}
        return {'sha256': digest(raw), 'bytes': len(raw), 'kind': kind, 'members': len(names), 'expanded_bytes': sum(i.file_size for i in infos), 'crc_verified': True, 'xml_parts': len(xml), 'internal_relationships': internal, 'external_relationships_unverified': external, 'unresolved_internal_relationships': unresolved, 'missing_content_types': missing_types, 'media': [{'part': n, 'bytes': len(data), 'sha256': digest(data)} for n in names if '/media/' in n for data in [z.read(n)]], 'structure_status': 'PACKAGE_CHECKS_PASSED' if not unresolved and not missing_types else 'PACKAGE_REVIEW', 'text_scope': 'WORD_MAIN_PARAGRAPHS_ONLY' if text is not None else 'NOT_EXTRACTED', 'summary': summary}, text


def compare(native, raw):
    original = raw.decode('utf-8', errors='strict')
    normalized = original.replace('\r\n', '\n')
    def compact(s):
        return re.sub(r'\s', '', s)
    a, b = compact(native), compact(normalized)
    # Bounded linear subsequence diagnostic. Never delete source text or infer
    # semantic equivalence. Only characterize surplus code points in the TXT.
    cursor, extras = 0, collections.Counter()
    for ch in b:
        if cursor < len(a) and ch == a[cursor]:
            cursor += 1
        else:
            extras[ch] += 1
    subsequence = cursor == len(a)
    separators = [len(s.strip()) for s in normalized.splitlines() if re.fullmatch(r'\s*_+\s*', s)]
    return {'raw_sha256': digest(raw), 'raw_bytes': len(raw), 'raw_utf16': units(original), 'native_utf16': units(native), 'crlf': original.count('\r\n'), 'raw_bom': original.startswith('\ufeff'), 'native_nonwhitespace_subsequence_of_raw': subsequence, 'surplus_nonwhitespace': dict(extras) if subsequence else None, 'underscore_separator_lines': len(separators), 'underscore_separator_units': sum(separators), 'raw_blank_lines': sum(not s.strip() for s in normalized.splitlines()), 'native_blank_lines': sum(not s.strip() for s in native.splitlines()), 'exact_text_equal': native == original, 'normalized_text_equal': native == normalized, 'whitespace_removed_equal': a == b, 'authority': 'DIAGNOSTIC_ONLY_KEEP_BOTH_ORIGINALS'}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('package', type=Path)
    p.add_argument('--compare-txt', type=Path)
    args = p.parse_args()
    result, text = audit(args.package)
    if args.compare_txt:
        if text is None or args.compare_txt.stat().st_size > MAX_RAW:
            raise ValueError('comparison unsupported or too large')
        result['comparison'] = compare(text, args.compare_txt.read_bytes())
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
