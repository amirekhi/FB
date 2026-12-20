/* AUTO-GENERATED stand-in — third-app / host module excluded from form-builder extraction */
import React from 'react';

export default function Stub() { return null; }
export const Message = Stub;
export const SuspenseFallbackSkeleton = Stub;
export const SystemAdminGate = ({ children }: { children?: React.ReactNode }) => React.createElement(React.Fragment, null, children);
export function useSchemaBuilderAccess() {
  return { canView: true, canEdit: true, canAdmin: true, loading: false, accessLevel: 'admin' as const };
}
export function useBuilderLayoutProps() { return {}; }
export function builderBrowserTabTitle(t?: string) { return t || 'Form Builder'; }
export const config = { demoMode: true };
export function cn(...args: unknown[]) { return args.filter(Boolean).join(" "); }
export const __formBuilderStub = true;
export const ATTACHMENT_ACCEPT: any = Stub;
export const ATTACHMENT_MAX_BYTES: any = Stub;
export const formatFileSize: any = Stub;
export const getAttachmentPreviewableTypes: any = Stub;
export const isAttachmentPreviewable: any = Stub;
export const resolveAttachmentPreviewKind: any = Stub;
export const buildPartitionAttachmentDownloadUrl: any = Stub;
export const buildPartitionAttachmentPreviewUrl: any = Stub;
export const buildPartitionAttachmentsBasePath: any = Stub;
export const deletePartitionAttachment: any = Stub;
export const downloadPartitionAttachment: any = Stub;
export const fetchPartitionAttachmentPreview: any = Stub;
export const listPartitionAttachments: any = Stub;
export const normalizeAttachmentList: any = Stub;
export const resolveAttachmentClientHeaders: any = Stub;
export const resolveClientCompanyId: any = Stub;
export const requireClientCompanyId: any = Stub;
export const previewPartitionAttachment: any = Stub;
export const uploadPartitionFile: any = Stub;
export const uploadPartitionFilesMulti: any = Stub;
export const FileUploadCard: any = Stub;
export const AttachmentList: any = Stub;
export const AttachmentFileThumb: any = Stub;
export const ATTACHMENT_ICON_WELL: any = Stub;
export const AttachmentManagerDialog: any = Stub;
export const AttachmentPreviewDialog: any = Stub;
export const useAttachmentsForEntity: any = ((v: any) => () => v)({ onAttachments: undefined, attachmentsLabel: undefined, attachmentsDialog: null });
export const resolveAttachmentMutationAllowed: any = Stub;
