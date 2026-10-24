import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from './config';
import { repositoryReportKey, repositoryUrlKey } from '../utils/repositoryStorage';

export interface RepositoryScanState { repositoryUrl:string; report:any|null; }

export async function getRepositoryScan(userId:string,projectId:string):Promise<RepositoryScanState>{
  if(!isFirebaseConfigured||!db)return {repositoryUrl:'',report:null};
  const snap=await getDoc(doc(db,'repositoryScans',`${userId}_${projectId}`));
  if(!snap.exists())return {repositoryUrl:'',report:null};
  const data=snap.data() as any;
  return {repositoryUrl:typeof data.repositoryUrl==='string'?data.repositoryUrl:'',report:data.report??null};
}

export async function saveRepositoryScan(userId:string,projectId:string,repositoryUrl:string,report:any):Promise<void>{
  if(!isFirebaseConfigured||!db)throw new Error('Firebase is not configured.');
  await setDoc(doc(db,'repositoryScans',`${userId}_${projectId}`),{ownerId:userId,projectId,repositoryUrl,report,updatedAt:serverTimestamp()},{merge:true});
}

export async function hydrateRepositoryScan(userId:string,projectId:string):Promise<RepositoryScanState>{
  const state=await getRepositoryScan(userId,projectId);
  try{
    localStorage.setItem(repositoryUrlKey(userId,projectId),state.repositoryUrl);
    localStorage.setItem(repositoryReportKey(userId,projectId),JSON.stringify(state.report));
    if(state.report){localStorage.setItem(repositoryUrlKey(userId),state.repositoryUrl);localStorage.setItem(repositoryReportKey(userId),JSON.stringify(state.report));}
    window.dispatchEvent(new CustomEvent('devmentor-repository-scan-changed',{detail:{projectId}}));
  }catch{}
  return state;
}
