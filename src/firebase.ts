import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { DivisionId, LogStatus, TeamId } from './data/organization';
import { AccessRole } from './utils/rbacLogic';
import { TimeLogEntry } from './utils/timesheetLogic';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export const BOOTSTRAPPED_ADMIN_EMAIL = 'aqyunmaulidin@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write'
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email
        })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export interface EmployeeProfile {
  uid: string;
  displayName: string;
  nip: string;
  jabatan: string;
  divisionId: DivisionId;
  teamId: TeamId;
  role: AccessRole;
}

export function isBootstrappedAdmin(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  );
}

export async function signInWithGoogle(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function loadOrInitUserProfile(user: User): Promise<EmployeeProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: String(data.uid ?? user.uid),
        displayName: String(data.displayName ?? user.displayName ?? 'Pegawai Biro KP'),
        nip: String(data.nip ?? ''),
        jabatan: String(data.jabatan ?? 'Pranata Hubungan Masyarakat Ahli Pertama'),
        divisionId: (data.divisionId as DivisionId) ?? 'bagian-1',
        teamId: (data.teamId as TeamId) ?? 'tim-media-sosial',
        role: (data.role as EmployeeProfile['role']) ?? 'pegawai'
      };
    }

    const adminUser = isBootstrappedAdmin(user);
    const defaultRole: EmployeeProfile['role'] = adminUser ? 'admin' : 'pegawai';
    const displayName = (
      adminUser ? 'Aqyun Rista Maulidin, S.Tr.Kom.' : user.displayName?.trim() || 'Pegawai Biro KP'
    ).slice(0, 100);
    const initialProfile: EmployeeProfile = {
      uid: user.uid,
      displayName: displayName.length >= 2 ? displayName : 'Pegawai Biro KP',
      nip: adminUser ? '200205302025062010' : '',
      jabatan: adminUser ? 'Pranata Komputer Ahli Pertama' : 'Staf Biro Komunikasi Publik',
      divisionId: adminUser ? 'subbag-tu' : 'bagian-1',
      teamId: adminUser ? 'subbag-tata-usaha' : 'tim-media-sosial',
      role: defaultRole
    };

    await setDoc(ref, {
      ...initialProfile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    return initialProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(profile: EmployeeProfile): Promise<void> {
  const path = `users/${profile.uid}`;
  try {
    await updateDoc(doc(db, 'users', profile.uid), {
      displayName: profile.displayName.trim().slice(0, 100),
      nip: profile.nip.trim().slice(0, 24),
      jabatan: profile.jabatan.trim().slice(0, 120),
      divisionId: profile.divisionId,
      teamId: profile.teamId,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function mapDocToTimeLog(id: string, data: Record<string, unknown>): TimeLogEntry {
  const createdTs = data.createdAt instanceof Timestamp ? data.createdAt.toDate().toISOString() : new Date().toISOString();
  const updatedTs = data.updatedAt instanceof Timestamp ? data.updatedAt.toDate().toISOString() : createdTs;

  return {
    id,
    ownerId: String(data.ownerId ?? ''),
    employeeName: String(data.employeeName ?? ''),
    employeeNip: String(data.employeeNip ?? ''),
    divisionId: (data.divisionId as DivisionId) ?? 'bagian-1',
    teamId: (data.teamId as TeamId) ?? 'tim-media-sosial',
    workDate: String(data.workDate ?? ''),
    startTime: String(data.startTime ?? '08:00'),
    endTime: String(data.endTime ?? '09:00'),
    durationHours: Number(data.durationHours ?? 1),
    activityDescription: String(data.activityDescription ?? ''),
    outputCategory: String(data.outputCategory ?? ''),
    outputTitle: String(data.outputTitle ?? ''),
    outputQuantity: Number(data.outputQuantity ?? 1),
    outputUnit: String(data.outputUnit ?? 'Dokumen'),
    evidenceUrl: String(data.evidenceUrl ?? ''),
    notes: String(data.notes ?? ''),
    status: (data.status as LogStatus) ?? 'draf',
    createdAtIso: createdTs,
    updatedAtIso: updatedTs
  };
}

export async function fetchCloudTimeLogs(_user: User, _adminAccess: boolean): Promise<TimeLogEntry[]> {
  const path = 'timeLogs';
  try {
    const colRef = collection(db, path);
    // All verified bureau members can view logs across all 2 Bagian + Subbagian TU
    const q = query(
      colRef,
      where('divisionId', 'in', ['bagian-1', 'bagian-2', 'subbag-tu']),
      limit(200)
    );
    const snapshot = await getDocs(q);
    const items = snapshot.docs.map((d) => mapDocToTimeLog(d.id, d.data() as Record<string, unknown>));
    return items.sort((a, b) => {
      if (a.workDate !== b.workDate) return b.workDate.localeCompare(a.workDate);
      return b.startTime.localeCompare(a.startTime);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCloudTimeLog(entry: Omit<TimeLogEntry, 'createdAtIso' | 'updatedAtIso'>): Promise<void> {
  const safeId = entry.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `timeLogs/${safeId}`;
  try {
    await setDoc(doc(db, 'timeLogs', safeId), {
      ownerId: entry.ownerId,
      employeeName: entry.employeeName.trim().slice(0, 100),
      employeeNip: entry.employeeNip.trim().slice(0, 24),
      divisionId: entry.divisionId,
      teamId: entry.teamId,
      workDate: entry.workDate,
      startTime: entry.startTime,
      endTime: entry.endTime,
      durationHours: entry.durationHours,
      activityDescription: entry.activityDescription.trim().slice(0, 400),
      outputCategory: entry.outputCategory.trim().slice(0, 80),
      outputTitle: entry.outputTitle.trim().slice(0, 200),
      outputQuantity: entry.outputQuantity,
      outputUnit: entry.outputUnit.trim().slice(0, 40),
      evidenceUrl: entry.evidenceUrl.trim().slice(0, 300),
      notes: entry.notes.trim().slice(0, 300),
      status: entry.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudTimeLog(
  logId: string,
  payload: Omit<TimeLogEntry, 'id' | 'ownerId' | 'createdAtIso' | 'updatedAtIso'>
): Promise<void> {
  const path = `timeLogs/${logId}`;
  try {
    await updateDoc(doc(db, 'timeLogs', logId), {
      employeeName: payload.employeeName.trim().slice(0, 100),
      employeeNip: payload.employeeNip.trim().slice(0, 24),
      divisionId: payload.divisionId,
      teamId: payload.teamId,
      workDate: payload.workDate,
      startTime: payload.startTime,
      endTime: payload.endTime,
      durationHours: payload.durationHours,
      activityDescription: payload.activityDescription.trim().slice(0, 400),
      outputCategory: payload.outputCategory.trim().slice(0, 80),
      outputTitle: payload.outputTitle.trim().slice(0, 200),
      outputQuantity: payload.outputQuantity,
      outputUnit: payload.outputUnit.trim().slice(0, 40),
      evidenceUrl: payload.evidenceUrl.trim().slice(0, 300),
      notes: payload.notes.trim().slice(0, 300),
      status: payload.status,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudTimeLogStatus(logId: string, status: LogStatus): Promise<void> {
  const path = `timeLogs/${logId}`;
  try {
    await updateDoc(doc(db, 'timeLogs', logId), {
      status,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudTimeLog(logId: string): Promise<void> {
  const path = `timeLogs/${logId}`;
  try {
    await deleteDoc(doc(db, 'timeLogs', logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
