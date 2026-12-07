/**
 * Client-side Firebase & Firestore initialization for Midnight (نص الليل).
 * Reads configuration from Vite environment variables (VITE_FIREBASE_*) for Vercel deployment,
 * with clean fallback to firebase-applet-config.json when running in AI Studio preview.
 */
import { getApp, getApps, initializeApp } from 'firebase/app';
import { doc, getDocFromServer, getFirestore, initializeFirestore } from 'firebase/firestore';
import appletConfig from '../../firebase-applet-config.json';

interface FirebaseRuntimeConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId?: string;
}

const envApiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim();
const envProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim();

const useEnvConfig =
  Boolean(envApiKey) &&
  envApiKey !== 'YOUR_FIREBASE_API_KEY' &&
  Boolean(envProjectId) &&
  envProjectId !== 'YOUR_PROJECT_ID';

const firebaseConfig: FirebaseRuntimeConfig = useEnvConfig
  ? {
      apiKey: envApiKey!,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || '',
      projectId: envProjectId!,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || '',
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '',
      appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() || '',
      firestoreDatabaseId: import.meta.env.VITE_FIREBASE_DATABASE_ID?.trim() || undefined,
    }
  : {
      apiKey: appletConfig.apiKey,
      authDomain: appletConfig.authDomain,
      projectId: appletConfig.projectId,
      storageBucket: appletConfig.storageBucket,
      messagingSenderId: appletConfig.messagingSenderId,
      appId: appletConfig.appId,
      firestoreDatabaseId: appletConfig.firestoreDatabaseId,
    };

export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);

function createFirestoreInstance() {
  const databaseId =
    firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
      ? firebaseConfig.firestoreDatabaseId
      : undefined;

  try {
    return initializeFirestore(
      firebaseApp,
      typeof window !== 'undefined'
        ? {
            experimentalForceLongPolling: true,
          }
        : {},
      databaseId,
    );
  } catch {
    return databaseId ? getFirestore(firebaseApp, databaseId) : getFirestore(firebaseApp);
  }
}

export const db = createFirestoreInstance();

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
} as const;

export type OperationTypeValue = (typeof OperationType)[keyof typeof OperationType];

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationTypeValue;
  path: string | null;
  authInfo: {
    userId: string | null;
    providerInfo: Array<{ providerId: string | null }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationTypeValue,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: null,
      providerInfo: [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(errInfo.error);
}

let connectionTested = false;

export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('يرجى التحقق من إعدادات Firebase في ملف البيئة.');
    }
  }
}

void testConnection();
