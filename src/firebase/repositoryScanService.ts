import { readOwnedProjectDocument } from './projectDocuments';
import { storage } from '../utils/browserStorage';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from './config';
import { isRepositoryReport, repositoryReportKey, repositoryUrlKey } from '../utils/repositoryStorage';

export interface RepositoryScanState { repositoryUrl:string; report:any|null; }

export async function getRepositoryScan(userId:string,projectId:string):Promise<RepositoryScanState>{
  if(!isFirebaseConfigured||!db)return {repositoryUrl:'',report:null};
  const data=await readOwnedProjectDocument(db,'repositoryScans',userId,projectId);
  if(!data)return {repositoryUrl:'',report:null};
  return {repositoryUrl:typeof data.repositoryUrl==='string'?data.repositoryUrl:'',report:isRepositoryReport(data.report)?data.report:null};
}

export async function saveRepositoryScan(userId:string,projectId:string,repositoryUrl:string,report:any):Promise<void>{
  if(!isFirebaseConfigured||!db)throw new Error('Firebase is not configured.');
  await setDoc(doc(db,'repositoryScans',`${userId}_${projectId}`),{ownerId:userId,projectId,repositoryUrl,report,updatedAt:serverTimestamp()},{merge:true});
}

export async function hydrateRepositoryScan(userId:string,projectId:string):Promise<RepositoryScanState>{
  const state=await getRepositoryScan(userId,projectId);
  try{
    storage.setItem(repositoryUrlKey(userId,projectId),state.repositoryUrl);
    storage.setItem(repositoryReportKey(userId,projectId),JSON.stringify(state.report));
    if(state.report){storage.setItem(repositoryUrlKey(userId),state.repositoryUrl);storage.setItem(repositoryReportKey(userId),JSON.stringify(state.report));}
    window.dispatchEvent(new CustomEvent('devmentor-repository-scan-changed',{detail:{projectId}}));
  }catch{}
  return state;
}
