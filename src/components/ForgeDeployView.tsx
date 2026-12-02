import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  LogOut,
  X,
} from 'lucide-react';
import { FORGE_ARTIFACTS } from '../core/forgeBundle';
import {
  getDriveAccessToken,
  initGoogleDriveAuth,
  signInWithGoogleForDrive,
  signOutGoogleDrive,
  uploadZipToGoogleDrive,
  type DriveUploadResult,
} from '../core/googleDrive';

const ARCHIVE_FILENAME = 'veriship-codegeist-2026.zip';

export function ForgeDeployView() {
  const [selectedId, setSelectedId] = useState(FORGE_ARTIFACTS[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Google Drive auth & upload state
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [showConfirmUpload, setShowConfirmUpload] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [uploadedFile, setUploadedFile] = useState<DriveUploadResult | null>(null);

  useEffect(() => {
    const unsubscribe = initGoogleDriveAuth(
      (user) => {
        setGoogleUser(user);
        setNeedsAuth(false);
      },
      () => {
        setGoogleUser(null);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  const activeFile =
    FORGE_ARTIFACTS.find((f) => f.id === selectedId) ?? FORGE_ARTIFACTS[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedId(activeFile.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setCopiedId(null);
    }
  };

  const handleDownloadFile = () => {
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.label;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setDriveError(null);
    try {
      const { user } = await signInWithGoogleForDrive();
      setGoogleUser(user);
      setNeedsAuth(false);
    } catch (err) {
      setDriveError(
        err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.'
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await signOutGoogleDrive();
    setGoogleUser(null);
    setNeedsAuth(true);
    setUploadedFile(null);
    setDriveError(null);
  };

  const handleConfirmDriveUpload = async () => {
    const token = getDriveAccessToken();
    if (!token) {
      setShowConfirmUpload(false);
      setNeedsAuth(true);
      setDriveError('Please sign in with Google again to authorize the upload.');
      return;
    }

    setIsUploading(true);
    setDriveError(null);
    try {
      const res = await fetch(`./${ARCHIVE_FILENAME}`);
      if (!res.ok) {
        throw new Error('Could not load the packaged project archive.');
      }
      const zipBlob = await res.blob();
      const uploaded = await uploadZipToGoogleDrive(zipBlob, ARCHIVE_FILENAME, token);
      setUploadedFile(uploaded);
      setShowConfirmUpload(false);
    } catch (err) {
      setDriveError(
        err instanceof Error ? err.message : 'Upload to Google Drive failed.'
      );
      setShowConfirmUpload(false);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Atlassian Forge Deployment & Codegeist Submission Kit
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Save the complete VeriShip project archive to your Google Drive or download it
            directly, then run the 4 Forge CLI steps below to deploy live to your Codegeist demo
            site.
          </p>
        </div>

        <a
          href={`./${ARCHIVE_FILENAME}`}
          download={ARCHIVE_FILENAME}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Download Project (.zip)
        </a>
      </div>

      {/* Google Drive Save Panel */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Save Project Archive to Google Drive
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Uploads <span className="font-mono text-xs text-slate-800">{ARCHIVE_FILENAME}</span>{' '}
              directly to your Google Drive so you can download it on any machine and run{' '}
              <span className="font-mono text-xs text-slate-800">npm install</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {needsAuth ? (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isSigningIn}
                className="inline-flex items-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 shadow-2xs transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
              >
                <svg
                  className="h-4 w-4 shrink-0"
                  viewBox="0 0 48 48"
                  aria-hidden="true"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
                {isSigningIn ? 'Signing in…' : 'Sign in with Google'}
              </button>
            ) : (
              <>
                <span className="text-xs text-slate-500">
                  Signed in as{' '}
                  <strong className="font-medium text-slate-900">
                    {googleUser?.email ?? 'Google Account'}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => setShowConfirmUpload(true)}
                  disabled={isUploading}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0052CC] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0747A6] disabled:opacity-60 whitespace-nowrap"
                >
                  <CloudUpload className="h-4 w-4" aria-hidden="true" />
                  {isUploading ? 'Uploading…' : 'Save to Google Drive'}
                </button>
                <button
                  type="button"
                  onClick={handleGoogleSignOut}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign out
                </button>
              </>
            )}
          </div>
        </div>

        {driveError && (
          <div
            role="alert"
            className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
          >
            {driveError}
          </div>
        )}

        {uploadedFile && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-900">
            <div>
              <p className="font-medium">
                Saved <span className="font-mono text-xs">{uploadedFile.name}</span> to your
                Google Drive.
              </p>
              <p className="mt-0.5 text-xs text-emerald-800">
                Download it from Drive, extract the folder, and run{' '}
                <span className="font-mono">npm install</span>.
              </p>
            </div>
            {uploadedFile.webViewLink && (
              <a
                href={uploadedFile.webViewLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
              >
                Open in Google Drive
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        )}
      </section>

      {/* 4-step deploy bar */}
      <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white md:grid-cols-4 md:divide-x md:divide-y-0">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">01. Build Custom UI</p>
          <p className="mt-1.5 font-mono text-xs text-slate-900">cd forge-app && npm run build:ui</p>
          <p className="mt-1 text-xs text-slate-500">Compiles React UI and copies assets into static/dist.</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">02. Register & Lint</p>
          <p className="mt-1.5 font-mono text-xs text-slate-900">forge register && forge lint</p>
          <p className="mt-1 text-xs text-slate-500">Binds your unique App ID and verifies manifest.yml.</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">03. Deploy Backend</p>
          <p className="mt-1.5 font-mono text-xs text-slate-900">forge deploy</p>
          <p className="mt-1 text-xs text-slate-500">Publishes Jira panels, Rovo Agent, and MCP tools.</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">04. Install to Demo Site</p>
          <p className="mt-1.5 font-mono text-xs text-slate-900">forge install --demo-site</p>
          <p className="mt-1 text-xs text-slate-500">Installs live into your provisioned Jira, Confluence & Rovo site.</p>
        </div>
      </section>

      {/* File browser + code viewer */}
      <section className="grid grid-cols-1 overflow-hidden rounded-lg border border-slate-200 bg-white lg:grid-cols-12">
        <div className="border-b border-slate-200 lg:col-span-4 lg:border-r lg:border-b-0">
          <div className="border-b border-slate-200 px-5 py-3.5 text-xs font-medium text-slate-500">
            Production Forge Files ({FORGE_ARTIFACTS.length})
          </div>
          <ul className="divide-y divide-slate-200">
            {FORGE_ARTIFACTS.map((file) => {
              const active = file.id === activeFile.id;
              return (
                <li key={file.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(file.id)}
                    className={`w-full px-5 py-3.5 text-left transition-colors ${
                      active ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <p
                      className={`font-mono text-xs font-semibold ${
                        active ? 'text-[#0052CC]' : 'text-slate-900'
                      }`}
                    >
                      {file.path}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{file.bonusTrack}</p>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="flex flex-col lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
            <div>
              <p className="font-mono text-sm font-semibold text-slate-900">{activeFile.path}</p>
              <p className="text-xs text-slate-500">{activeFile.purpose}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                {copiedId === activeFile.id ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy File
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadFile}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Save
              </button>
            </div>
          </div>

          <pre className="max-h-[540px] flex-1 overflow-auto bg-slate-950 p-5 font-mono text-xs leading-relaxed text-slate-100">
            {activeFile.content}
          </pre>
        </div>
      </section>

      {/* Mandatory explicit user confirmation modal before writing to Google Drive */}
      {showConfirmUpload && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="drive-upload-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
        >
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <h3
                id="drive-upload-confirm-title"
                className="text-base font-semibold text-slate-900"
              >
                Upload project archive to Google Drive?
              </h3>
              <button
                type="button"
                onClick={() => setShowConfirmUpload(false)}
                aria-label="Close confirmation dialog"
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              This will create a new file named{' '}
              <span className="font-mono text-xs font-semibold text-slate-900">
                {ARCHIVE_FILENAME}
              </span>{' '}
              (~2.0 MB) in your Google Drive ({googleUser?.email ?? 'signed-in account'}). No
              existing files will be modified or deleted.
            </p>
            <div className="mt-5 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowConfirmUpload(false)}
                disabled={isUploading}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDriveUpload}
                disabled={isUploading}
                className="rounded-lg bg-[#0052CC] px-4 py-2 text-sm font-medium text-white hover:bg-[#0747A6] disabled:opacity-60"
              >
                {isUploading ? 'Uploading…' : 'Confirm Upload'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
