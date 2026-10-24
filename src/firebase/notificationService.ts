import {
  collection, deleteDoc, doc, getDocs, limit, onSnapshot, orderBy, query, serverTimestamp,
  startAfter, updateDoc, where, writeBatch, type DocumentData, type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './config';
import type { AppNotification, ProductUpdate } from '../types/notifications';
import type { ScreenId } from '../types/blueprint';

const VALID_SCREENS = new Set<ScreenId>([
  'landing','login','create_project','dashboard','architecture_spec','specification','pages_planner','frontend_planner','backend_planner','database_planner','auth_planner','uiux_planner','learn','courses','practice','code_editor','projects','skills','profile','achievements','analytics','settings','ai_tools','ai_copilot','ai_lab','prompt_generator','build_guide','roadmap','security','testing','deployment','repository_health','project_doctor','error_center','feature_builder','vibe_workspace','notifications','whats_new',
]);

const toIso = (value: any) => value?.toDate ? value.toDate().toISOString() : value instanceof Date ? value.toISOString() : typeof value === 'string' ? value : new Date().toISOString();
const mapNotification = (snapshot: QueryDocumentSnapshot<DocumentData>): AppNotification => {
  const data = snapshot.data();
  const screen = VALID_SCREENS.has(data.actionScreen as ScreenId) ? data.actionScreen as ScreenId : undefined;
  return {
    id:snapshot.id,userId:String(data.userId||''),title:String(data.title||''),message:String(data.message||''),
    category:data.category,priority:data.priority,channel:data.channel||'in_app',read:Boolean(data.read),actionLabel:data.actionLabel?String(data.actionLabel):undefined,
    actionScreen:screen,actionUrl:typeof data.actionUrl==='string'&&/^https:\/\//.test(data.actionUrl)?data.actionUrl:undefined,sourceId:data.sourceId?String(data.sourceId):undefined,
    dedupeKey:data.dedupeKey?String(data.dedupeKey):undefined,emailSent:Boolean(data.emailSent),emailStatus:data.emailStatus||'not_required',emailAttempts:Number(data.emailAttempts||0),
    createdAt:toIso(data.createdAt),readAt:data.readAt?toIso(data.readAt):undefined,expiresAt:data.expiresAt?toIso(data.expiresAt):undefined,
  };
};
const activeOnly = (items: AppNotification[]) => items.filter((item)=>!item.expiresAt || Date.parse(item.expiresAt)>Date.now());

export function subscribeNotificationPreview(userId:string,onChange:(items:AppNotification[])=>void,onError?:(error:Error)=>void,pageSize=8) {
  if(!isFirebaseConfigured||!db){onChange([]);return()=>{};}
  const q=query(collection(db,'notifications'),where('userId','==',userId),where('inAppVisible','==',true),orderBy('createdAt','desc'),limit(pageSize));
  return onSnapshot(q,(snap)=>onChange(activeOnly(snap.docs.map(mapNotification))),error=>onError?.(error));
}

export function subscribeUnreadNotificationCount(userId:string,onChange:(count:number)=>void,onError?:(error:Error)=>void) {
  if(!isFirebaseConfigured||!db){onChange(0);return()=>{};}
  const q=query(collection(db,'notifications'),where('userId','==',userId),where('inAppVisible','==',true),where('read','==',false),limit(99));
  return onSnapshot(q,(snap)=>onChange(snap.docs.filter((d)=>{const expires=d.data().expiresAt;return !expires||toIso(expires)>new Date().toISOString();}).length),error=>onError?.(error));
}

export async function markNotificationRead(userId:string,notificationId:string) {
  if(!isFirebaseConfigured||!db)return;
  void userId;
  await updateDoc(doc(db,'notifications',notificationId),{read:true,readAt:serverTimestamp()});
}

export async function markNotificationsRead(userId:string,ids:string[]) {
  if(!isFirebaseConfigured||!db||!ids.length)return;
  void userId;
  const batch=writeBatch(db); ids.slice(0,100).forEach((id)=>batch.update(doc(db!,'notifications',id),{read:true,readAt:serverTimestamp()})); await batch.commit();
}

export async function deleteReadNotification(userId:string,notificationId:string) {
  if(!isFirebaseConfigured||!db)return;
  // Security rules only permit deleting an already-read notification owned by this user.
  void userId; await deleteDoc(doc(db,'notifications',notificationId));
}

export async function loadNotificationPage(userId:string,pageSize=30,cursor?:QueryDocumentSnapshot<DocumentData>) {
  if(!isFirebaseConfigured||!db)return {items:[] as AppNotification[],cursor:undefined as QueryDocumentSnapshot<DocumentData>|undefined,hasMore:false};
  const base=[where('userId','==',userId),where('inAppVisible','==',true),orderBy('createdAt','desc'),...(cursor?[startAfter(cursor)]:[]),limit(pageSize)];
  const snap=await getDocs(query(collection(db,'notifications'),...base));
  return {items:activeOnly(snap.docs.map(mapNotification)),cursor:snap.docs.at(-1),hasMore:snap.size===pageSize};
}

export async function loadProductUpdates(pageSize=30):Promise<ProductUpdate[]> {
  if(!isFirebaseConfigured||!db)return [];
  const q=query(collection(db,'productUpdates'),where('published','==',true),orderBy('publishedAt','desc'),limit(pageSize));
  const snap=await getDocs(q);
  return snap.docs.map((item)=>{const data=item.data();return {id:item.id,title:String(data.title||''),summary:String(data.summary||''),description:String(data.description||''),category:data.category,version:data.version?String(data.version):undefined,actionScreen:VALID_SCREENS.has(data.actionScreen as ScreenId)?data.actionScreen:undefined,published:true,publishedAt:toIso(data.publishedAt)};});
}

export function isSafeNotificationScreen(value:unknown):value is ScreenId { return VALID_SCREENS.has(value as ScreenId); }
