#!/usr/bin/env node
/** Refresh only derived source-count fields; never creates editorial acceptances. */
import assert from 'node:assert/strict';
const driftPrefixes=['coverage snapshot stale: raw_original_sources:','coverage snapshot stale: original_archive_09_files:','raw_source_files:','nine_folder_files:'];
export function sourceRefreshPlan(board,coverage,global,archiveCount,head,date,faults=[]){
 if(faults.some(x=>!driftPrefixes.some(p=>x.startsWith(p))))throw Error('Non-count faults must be repaired first: '+faults.filter(x=>!driftPrefixes.some(p=>x.startsWith(p))).join('; '));
 if(!global||global.faults?.length||!(/^[a-f0-9]{40}$/.test(head)))throw Error('Verified live Git inventory required');
 const b=structuredClone(board), c=structuredClone(coverage), f=b.fact_snapshot, m=c.current_operational_metrics, task=b.tasks.find(t=>t.id==='NEXT-009');
 const total=global.source_total, accepted=global.accepted_full_file_count, pending=global.pending_full_file_count, progress=task?.progress;
 if(![total,accepted,pending,archiveCount].every(Number.isInteger)||accepted+pending!==total||pending<0||archiveCount<0)throw Error('Invalid live source totals');
 if(!progress||accepted!==progress.verified_complete||accepted!==f.all_source_full_file_editorial_accepted||accepted!==m.all_source_full_file_editorial_accepted)throw Error('Editorial acceptance changed; use full semantic review workflow');
 if(f.raw_source_files!==m.raw_original_sources||f.nine_folder_files!==m.original_archive_09_files||progress.pending+accepted!==f.raw_source_files||f.all_source_full_file_editorial_remaining!==progress.pending||f.all_source_full_file_editorial_pending!==progress.pending||m.all_source_full_file_editorial_pending!==progress.pending)throw Error('Existing board/count fields disagree; investigate instead of overwriting');
 if(total<f.raw_source_files||archiveCount<f.nine_folder_files)throw Error('Sources disappeared; inspect deletions/renames explicitly');
 if(total===f.raw_source_files&&archiveCount===f.nine_folder_files)return {changed:false};
 const oldTotal=f.raw_source_files, oldArchive=f.nine_folder_files;
 f.raw_source_files=total;f.nine_folder_files=archiveCount;f.all_source_full_file_editorial_remaining=pending;f.all_source_full_file_editorial_pending=pending;
 m.raw_original_sources=total;m.original_archive_09_files=archiveCount;m.all_source_full_file_editorial_pending=pending;
 m.limitations=date+' 動態盤點 '+total+' 份，'+accepted+' 份既有驗收、'+pending+' 份待驗；09 頂層普通原文檔 '+archiveCount+' 份，影像原件納入全庫但不冒充文字驗收。以下舊快照保留。\n'+m.limitations;
 progress.pending=pending;b.updated_at=date;
 const stage='SOURCE_INTAKE_REFRESH__'+accepted+'_REGISTERED_OF_'+total;
 const scope='依 Git HEAD 重新盤點：來源 '+oldTotal+'→'+total+'，09 頂層原文 '+oldArchive+'→'+archiveCount+'；影像原件獨立驗證，不新增整檔語義驗收。';
 const unfinished=pending+' 份待審；本次盤點提交仍需完整 CI 實證，Canon 及 PREWRITE HOLD 不變。';
 const next='核對此次提交的完整 CI 和搜尋回執；新增資料仍保留待驗狀態，後續研究按原來源與版本規則。';
 b.latest_progress={task_id:'NEXT-009',stage,scope,commit:head,ci_result:'pending',ci_run_url:null,not_finished:unfinished,next_step:next};
 const entry={date,batch:'NEXT-009-SOURCE-INTAKE-'+head,stage,head_sha:head,scope,unfinished,next,problems:['來源清冊計數落後實際 Git 樹'],root_causes:['新增來源未同步派生快照；影像與文字原文須分開統計'],fixes:['只刷新派生來源及待審數，保留既有驗收集合與歷史證明'],prevention:['新增來源提交後使用狀態檢查 --refresh-source-counts；原件 SHA、版本與語義門禁仍由 CI 驗證'],accepted,pending,verification:{status:'pending'}};
 return {changed:true,board:b,coverage:c,entry};
}
export function sourceRefreshNegativeTests(board,coverage,global,archiveCount,head,date){
 assert.throws(()=>sourceRefreshPlan(board,coverage,global,archiveCount,head,date,['non-count corruption']));
 assert.throws(()=>sourceRefreshPlan(board,coverage,{...global,accepted_full_file_count:global.accepted_full_file_count+1,pending_full_file_count:global.pending_full_file_count-1},archiveCount,head,date));
 assert.throws(()=>sourceRefreshPlan(board,coverage,{...global,source_total:0,accepted_full_file_count:0,pending_full_file_count:0},archiveCount,head,date));
}
