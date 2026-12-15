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
  const projectUrlKey = repositoryUrlKey(userId, projectId);
  const projectReportKey = repositoryReportKey(userId, projectId);
  const latestUrlKey = repositoryUrlKey(userId);
  const latestReportKey = repositoryReportKey(userId);
  const previousProjectUrl = storage.getItem(projectUrlKey);
  const previousProjectReport = storage.getItem(projectReportKey);
  const previousLatestUrl = storage.getItem(latestUrlKey);
  const previousLatestReport = storage.getItem(latestReportKey);
  const state=await getRepositoryScan(userId,projectId);
  if (!state.report || storage.getItem(projectUrlKey) !== previousProjectUrl || storage.getItem(projectReportKey) !== previousProjectReport)
    return state;
  const serialized = JSON.stringify(state.report);
  storage.setItem(projectUrlKey, state.repositoryUrl);
  storage.setItem(projectReportKey, serialized);
  if (storage.getItem(latestUrlKey) === previousLatestUrl && storage.getItem(latestReportKey) === previousLatestReport) {
    storage.setItem(latestUrlKey, state.repositoryUrl);
    storage.setItem(latestReportKey, serialized);
  }
  if (typeof window !== 'undefined')
    window.dispatchEvent(new CustomEvent('devmentor-repository-scan-changed', { detail: { projectId } }));
  return state;
}
