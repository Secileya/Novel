/* Apps Script raw binary writer with durable preallocated id, under shared lock.
 * Requires owner-only private folder and actual Drive advanced service.
 */
function novelV5RawIntentServices_(S,io,folder,writer,held,services,budget,displayName){
 if(displayName!==undefined&&(typeof displayName!=='string'||!displayName||displayName.length>240||/[\/\\\u0000-\u001f]/.test(displayName)))throw Error('RAW_DISPLAY_NAME_INVALID');
 var audit=NovelV5PublicationStorage.build(S,io,held,'raw_create_intent');
 function folderCheck(){var m=services.meta(folder),p=novelV5Call_('drive',()=>Drive.Permissions.list(folder,{fields:'nextPageToken,permissions(type,role)',supportsAllDrives:true}));
  if(m.id!==folder||m.mimeType!=='application/vnd.google-apps.folder'||m.trashed!==false||m.ownedByMe!==true||m.shared!==false||m.driveId||!p||p.nextPageToken||!Array.isArray(p.permissions)||p.permissions.length!==1||p.permissions[0].type!=='user'||p.permissions[0].role!=='owner')throw Error('PRIVATE_FOLDER_UNVERIFIED');
 }
 function status(e){var n=Number(e&&(e.httpStatus||e.statusCode||e.code));if(Number.isFinite(n)&&n>0)return n;var msg=String(e&&e.message||'');if(/\b404\b|File not found:/i.test(msg))return 404;if(/\b409\b|already exists/i.test(msg))return 409;return 0;}
 return NovelV5RawIntent.create(S,{held,digestText:io.digest,digestBytes:services.digestBytes,getJournal:audit.getJournal,putJournal:audit.putJournal,checkFolder:folderCheck,
  findLegacy:key=>{
   var q="trashed = false and '"+folder+"' in parents and appProperties has {key='v5PrivateRawKey' and value='"+key+"'}";
   var r=novelV5Call_('drive',()=>Drive.Files.list({q,fields:'nextPageToken,incompleteSearch,files(id)',pageSize:100}));
   if(!r||r.nextPageToken||r.incompleteSearch||!Array.isArray(r.files))throw Error('RAW_INTENT_LEGACY_SEARCH_INCOMPLETE');
   return r.files.map(x=>x.id);
  },
  allocate:()=>{var r=novelV5Call_('drive',()=>Drive.Files.generateIds({count:1,space:'drive',type:'files'}));if(!r||!Array.isArray(r.ids)||r.ids.length!==1)throw Error('RAW_INTENT_ID_INVALID');return r.ids[0];},
  findById:id=>{try{return services.meta(id);}catch(e){if(e&&e.v5Deferred)throw e;if(status(e)===404)return null;throw e;}},
  createAt:(id,bytes,p)=>{
   budget.reserve({drive:20,blob:12,fetch:2},20000);
   return novelV5Call_('drive',()=>Drive.Files.create({id,name:displayName||'NOVEL_V5_PRIVATE_RAW_'+p.key,parents:[folder],mimeType:p.mime,appProperties:{v5PrivateRawKey:p.key,novelV5Writer:writer}},Utilities.newBlob(bytes,p.mime),{fields:'id'}));
  },isConflict:e=>status(e)===409,readPrivate:services.readPrivate},folder,writer);
}
