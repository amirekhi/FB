'use client';

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { CloudUpload, File as FileIcon, Loader2, Upload, X } from 'lucide-react';
import { FileInputProps, FormElementRef } from '../types';
import { cn, validateField } from '../../../shared/utils';
import { getLabelClasses, errorTextClasses,
  inputErrorBorderClasses,
} from '../utils/field-styles';
import { FORM_CONTROL_DISABLED_SURFACE_CLASSES } from '@/gradian-ui/shared/configs/ui-config';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { ImageViewerDialog } from '@/gradian-ui/form-builder/form-elements/components/ImageViewerDialog';
import {
  isImageFile,
  resolveFieldImageSrc,
} from '@/gradian-ui/shared/utils/field-image-src';
import { Progress } from '@/components/ui/progress';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import {
  getDefaultLanguage,
  getT,
  isRTL,
} from '@/gradian-ui/shared/utils/translation-utils';

type FileUploadStatus = 'uploading' | 'error';

type PendingUpload = {
  id: string;
  file: File;
  progress: number;
  status: FileUploadStatus;
  errorMessage?: string;
};

function createUploadId(file: File): string {
  return `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Read the file so we can surface real load progress before committing the value. */
function readFileWithProgress(
  file: File,
  onProgress: (pct: number) => void,
): Promise<void> {
  const minVisibleMs = 420;
  const startedAt = Date.now();

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    let lastPct = 4;
    onProgress(lastPct);

    // Small files often skip progress events — keep the bar moving.
    const tick = window.setInterval(() => {
      lastPct = Math.min(90, lastPct + 8);
      onProgress(lastPct);
    }, 80);

    reader.onprogress = (event) => {
      if (!event.lengthComputable || event.total <= 0) return;
      lastPct = Math.max(lastPct, Math.min(99, Math.round((event.loaded / event.total) * 100)));
      onProgress(lastPct);
    };
    reader.onload = () => {
      window.clearInterval(tick);
      onProgress(100);
      const wait = Math.max(0, minVisibleMs - (Date.now() - startedAt));
      window.setTimeout(() => resolve(), wait);
    };
    reader.onerror = () => {
      window.clearInterval(tick);
      reject(reader.error ?? new Error('Failed to read file'));
    };
    reader.readAsArrayBuffer(file);
  });
}

function acceptLooksLikeImages(accept: string): boolean {
  const normalized = accept.trim().toLowerCase();
  if (!normalized || normalized === '*/*') return false;
  return (
    normalized.includes('image/') ||
    normalized.includes('image/*') ||
    /\.(png|jpe?g|gif|webp|bmp|svg|heic|heif|avif)(\s|,|$)/i.test(normalized)
  );
}

const IMAGE_FILE_EXT = /^\.(png|jpe?g|gif|webp|bmp|svg|heic|heif|avif)$/i;

/** True when every accepted token is an image type (so `image/*` is not shown raw in RTL). */
function acceptIsImagesOnly(accept: string): boolean {
  const parts = accept.split(',').map((part) => part.trim()).filter(Boolean);
  if (parts.length === 0 || parts.includes('*/*')) return false;
  return parts.every(
    (part) => part === 'image/*' || part.toLowerCase().startsWith('image/') || IMAGE_FILE_EXT.test(part),
  );
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function formatList(items: string[]): string {
  if (items.length === 1) return items[0]!;
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

/** Human-readable accept hint — avoids dumping long MIME/extension lists in the UI. */
function formatAcceptHint(accept: string): string {
  if (!accept || accept === '*/*') return '';

  const parts = accept.split(',').map((s) => s.trim()).filter(Boolean);
  const extensions = parts.filter((p) => p.startsWith('.'));

  if (parts.length <= 5 && accept.length <= 60) {
    const display = extensions.length > 0 ? extensions : parts;
    return display.join(', ');
  }

  const extSet = new Set(extensions);
  const hasOffice = ['.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx'].some((e) => extSet.has(e));
  const hasImages = ['.png', '.jpg', '.jpeg', '.webp', '.gif'].some((e) => extSet.has(e));
  const hasText = ['.txt', '.md', '.csv', '.json', '.xml', '.html', '.htm'].some((e) => extSet.has(e));

  if (extensions.length >= 10 && (extSet.has('.pdf') || hasOffice)) {
    return 'Documents, spreadsheets, presentations, images, and text files';
  }

  const categories: string[] = [];
  if (extSet.has('.pdf')) categories.push('PDF');
  if (hasOffice) categories.push('Office documents');
  if (hasImages) categories.push('images');
  if (hasText) categories.push('text files');
  if (extSet.has('.epub')) categories.push('eBooks');
  if (extSet.has('.msg')) categories.push('Outlook messages');

  if (categories.length > 0) return formatList(categories);
  if (parts.length <= 3) return parts.join(', ');
  return 'Selected file types';
}

function normalizeSelectedFiles(value: unknown): File[] {
  if (!value) return [];
  if (value instanceof File) return [value];
  if (Array.isArray(value)) {
    return value.filter((item): item is File => item instanceof File);
  }
  return [];
}

function FileImageThumbnail({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={cn(
          'shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-0',
          'ring-offset-background transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/40',
          'dark:border-slate-700 dark:bg-slate-800',
          className,
        )}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
        aria-label={`Preview ${alt}`}
      >
        <img
          src={src}
          alt=""
          className="h-14 w-14 object-contain"
          loading="lazy"
        />
      </button>
      <ImageViewerDialog
        open={open}
        onOpenChange={setOpen}
        src={src}
        title={alt || 'Image'}
      />
    </>
  );
}

function SelectedFileCard({
  file,
  index,
  disabled,
  onRemove,
  progress,
  status,
  errorMessage,
  uploadingLabel,
  progressOfTemplate,
  removeLabel,
  rtl = false,
}: {
  file: File;
  index: number;
  disabled?: boolean;
  onRemove: (e: React.MouseEvent, index: number) => void;
  progress?: number;
  status?: FileUploadStatus;
  errorMessage?: string;
  uploadingLabel?: string;
  progressOfTemplate?: string;
  removeLabel?: string;
  rtl?: boolean;
}) {
  const [previewUrl, setPreviewUrl] = useState('');
  const [viewerOpen, setViewerOpen] = useState(false);
  const showImage = isImageFile(file);
  const isUploading = status === 'uploading';
  const isError = status === 'error';
  const pct = Math.min(100, Math.max(0, progress ?? 0));

  useEffect(() => {
    if (!showImage) {
      setPreviewUrl('');
      return;
    }
    const next = URL.createObjectURL(file);
    setPreviewUrl(next);
    return () => {
      URL.revokeObjectURL(next);
    };
  }, [file, showImage]);

  const sizeLabel =
    isUploading && progressOfTemplate
      ? progressOfTemplate
          .replace('{{loaded}}', formatFileSize((file.size * pct) / 100))
          .replace('{{total}}', formatFileSize(file.size))
      : formatFileSize(file.size);

  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-lg border bg-white/90 px-3 py-2.5 shadow-sm dark:bg-slate-900/80',
        isError
          ? 'border-red-300/80 dark:border-red-500/40'
          : 'border-slate-200/80 dark:border-slate-700',
      )}
      aria-busy={isUploading || undefined}
    >
      {showImage && previewUrl ? (
        <>
          <button
            type="button"
            className="relative shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-0 transition hover:opacity-95 dark:border-slate-700 dark:bg-slate-800"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (isUploading) return;
              setViewerOpen(true);
            }}
            aria-label={`Preview ${file.name}`}
            disabled={isUploading}
          >
            <img
              src={previewUrl}
              alt=""
              className={cn('h-14 w-14 object-contain', isUploading && 'opacity-70')}
            />
            {isUploading ? (
              <span className="absolute inset-0 flex items-center justify-center bg-white/50 dark:bg-slate-950/40">
                <Loader2 className="h-4 w-4 animate-spin text-slate-600 dark:text-slate-200" />
              </span>
            ) : null}
          </button>
          <ImageViewerDialog
            open={viewerOpen}
            onOpenChange={setViewerOpen}
            src={previewUrl}
            title={file.name}
          />
        </>
      ) : (
        <FileIcon className="h-8 w-8 shrink-0 text-slate-500" aria-hidden />
      )}
      <div className="min-w-0 flex-1 space-y-1">
        <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
          {file.name}
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">{sizeLabel}</p>
          {isUploading ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 ring-1 ring-inset ring-slate-200/70 dark:bg-white/[0.06] dark:text-slate-300 dark:ring-white/10">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
              {uploadingLabel ?? 'Uploading…'}
            </span>
          ) : null}
          {isError ? (
            <span className="inline-flex items-center rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-medium text-red-600 ring-1 ring-inset ring-red-200/70 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-400/20">
              {errorMessage || 'Upload failed'}
            </span>
          ) : null}
        </div>
        {isUploading ? (
          <Progress
            value={pct}
            dir={rtl ? 'rtl' : 'ltr'}
            className="mt-1 h-1.5 bg-slate-100 dark:bg-white/[0.08] [&>div]:bg-cyan-500/90 dark:[&>div]:bg-cyan-400/80"
          />
        ) : null}
      </div>
      {!disabled && !isUploading && (
        <button
          type="button"
          onClick={(e) => onRemove(e, index)}
          className="shrink-0 rounded-full p-1.5 text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-800 dark:hover:bg-slate-700 dark:hover:text-slate-200"
          title={removeLabel ?? 'Remove file'}
          aria-label={removeLabel ?? `Remove ${file.name}`}
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

function resolveAllowMultiple(
  explicit: boolean | undefined,
  configValue: unknown,
  validationValue: unknown,
  accept: string,
): boolean {
  if (typeof explicit === 'boolean') return explicit;
  if (typeof configValue === 'boolean') return configValue;
  if (typeof validationValue === 'boolean') return validationValue;
  return acceptIsImagesOnly(accept);
}

function readFileFieldOptions(
  config: FileInputProps['config'],
  props: Pick<FileInputProps, 'accept' | 'multiple' | 'maxFileSize' | 'enableDragAndDrop'>
) {
  const validation =
    config?.validation && typeof config.validation === 'object' ? config.validation : {};
  const cfg = config as Record<string, unknown> | undefined;

  return {
    accept:
      props.accept ??
      (cfg?.accept as string | undefined) ??
      (validation.accept as string | undefined) ??
      '*/*',
    multiple: resolveAllowMultiple(
      props.multiple,
      cfg?.multiple,
      (validation as { multiple?: unknown }).multiple,
      props.accept ??
        (cfg?.accept as string | undefined) ??
        (validation.accept as string | undefined) ??
        '*/*',
    ),
    maxFileSize:
      props.maxFileSize ??
      (cfg?.maxFileSize as number | undefined) ??
      (validation.maxFileSize as number | undefined),
    enableDragAndDrop:
      props.enableDragAndDrop ??
      Boolean(cfg?.enableDragAndDrop ?? validation.enableDragAndDrop),
  };
}

export const FileInput = forwardRef<FormElementRef, FileInputProps>(
  (
    {
      config,
      value,
      onChange,
      onBlur,
      onFocus,
      error,
      disabled = false,
      required = false,
      accept,
      multiple,
      maxFileSize,
      enableDragAndDrop,
      onFileSelect,
      className,
      touched,
      ...props
    },
    ref
  ) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const [dragActive, setDragActive] = useState(false);
    const [sizeError, setSizeError] = useState<string | null>(null);
    const [pendingUploads, setPendingUploads] = useState<PendingUpload[]>([]);
    const uploadGenerationRef = useRef(0);
    const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
    const defaultLang = getDefaultLanguage();
    const rtl = isRTL(language);
    const uploadingLabel = getT(TRANSLATION_KEYS.ATTACHMENTS_UPLOADING, language, defaultLang);
    const progressOfTemplate = getT(
      TRANSLATION_KEYS.ATTACHMENTS_PROGRESS_OF,
      language,
      defaultLang,
    );
    const uploadFailedLabel = getT(TRANSLATION_KEYS.FILE_INPUT_UPLOAD_FAILED, language, defaultLang);
    const removeFileLabel = getT(TRANSLATION_KEYS.FILE_INPUT_REMOVE, language, defaultLang);
    const imagesLabel = getT(TRANSLATION_KEYS.FILE_INPUT_IMAGES, language, defaultLang);

    const { accept: acceptTypes, multiple: allowMultiple, maxFileSize: maxSize, enableDragAndDrop: useDropZone } =
      readFileFieldOptions(config, { accept, multiple, maxFileSize, enableDragAndDrop });

    const showUploadProgress = acceptLooksLikeImages(acceptTypes);
    const selectedFiles = normalizeSelectedFiles(value);
    const persistedImageSrc = useMemo(() => {
      if (selectedFiles.length > 0 || pendingUploads.length > 0) return '';
      return resolveFieldImageSrc(value);
    }, [selectedFiles.length, pendingUploads.length, value]);
    const isUploading = pendingUploads.some((item) => item.status === 'uploading');

    useImperativeHandle(ref, () => ({
      focus: () => inputRef.current?.focus(),
      blur: () => inputRef.current?.blur(),
      validate: () => {
        if (!config?.validation) return true;
        const result = validateField(value, config.validation);
        return result.isValid;
      },
      reset: () => {
        uploadGenerationRef.current += 1;
        if (inputRef.current) {
          inputRef.current.value = '';
        }
        setSizeError(null);
        setPendingUploads([]);
        onChange?.('');
      },
      getValue: () => value,
      setValue: (newValue) => onChange?.(newValue),
    }));

    const isMultiple = Boolean(allowMultiple);

    const updatePendingProgress = useCallback((id: string, progress: number) => {
      setPendingUploads((prev) =>
        prev.map((item) =>
          item.id === id && item.status === 'uploading'
            ? { ...item, progress: Math.max(item.progress, progress) }
            : item,
        ),
      );
    }, []);

    const commitFiles = useCallback(
      (files: File[]) => {
        if (files.length === 0) return;
        if (isMultiple) {
          onChange?.(files);
        } else {
          onChange?.(files[0]);
        }
      },
      [isMultiple, onChange],
    );

    const applyFiles = (fileList: FileList) => {
      const list = Array.from(fileList);
      if (list.length === 0) return;

      if (maxSize) {
        const tooLarge = list.find((f) => f.size > maxSize);
        if (tooLarge) {
          setSizeError(`"${tooLarge.name}" exceeds the maximum size of ${formatFileSize(maxSize)}`);
          return;
        }
      }

      setSizeError(null);
      onFileSelect?.(fileList);

      const mergeIncoming = (incoming: File[]) =>
        isMultiple ? [...selectedFiles, ...incoming] : incoming;

      if (!showUploadProgress) {
        commitFiles(mergeIncoming(list));
        return;
      }

      const generation = ++uploadGenerationRef.current;
      const incoming: PendingUpload[] = list.map((file) => ({
        id: createUploadId(file),
        file,
        progress: 4,
        status: 'uploading',
      }));
      setPendingUploads(incoming);

      void (async () => {
        const accepted: File[] = [];
        for (const item of incoming) {
          if (uploadGenerationRef.current !== generation) return;
          try {
            await readFileWithProgress(item.file, (pct) => {
              if (uploadGenerationRef.current !== generation) return;
              updatePendingProgress(item.id, pct);
            });
            if (uploadGenerationRef.current !== generation) return;
            updatePendingProgress(item.id, 100);
            accepted.push(item.file);
          } catch {
            if (uploadGenerationRef.current !== generation) return;
            setPendingUploads((prev) =>
              prev.map((row) =>
                row.id === item.id
                  ? {
                      ...row,
                      status: 'error',
                      progress: 100,
                      errorMessage: uploadFailedLabel,
                    }
                  : row,
              ),
            );
          }
        }

        if (uploadGenerationRef.current !== generation) return;
        if (accepted.length > 0) {
          commitFiles(mergeIncoming(accepted));
        }
        // Keep failed rows visible; clear successful ones once value owns them.
        setPendingUploads((prev) => prev.filter((row) => row.status === 'error'));
      })();
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (files && files.length > 0) {
        applyFiles(files);
      }
    };

    const handleBlur = () => {
      onBlur?.();
    };

    const handleFocus = () => {
      onFocus?.();
    };

    const handleDrag = useCallback((e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.type === 'dragenter' || e.type === 'dragover') {
        setDragActive(true);
      } else if (e.type === 'dragleave') {
        setDragActive(false);
      }
    }, []);

    const handleDrop = (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setDragActive(false);
      if (disabled || isUploading) return;
      const files = e.dataTransfer.files;
      if (files?.length) {
        applyFiles(files);
      }
    };

    const handleZoneClick = useCallback(() => {
      if (!disabled && !isUploading) {
        inputRef.current?.click();
      }
    }, [disabled, isUploading]);

    const handleClear = (e: React.MouseEvent) => {
      e.stopPropagation();
      uploadGenerationRef.current += 1;
      if (inputRef.current) {
        inputRef.current.value = '';
      }
      setSizeError(null);
      setPendingUploads([]);
      onChange?.(isMultiple ? [] : '');
    };

    const handleRemoveFile = (e: React.MouseEvent, index: number) => {
      e.stopPropagation();
      if (!isMultiple) {
        handleClear(e);
        return;
      }
      const next = selectedFiles.filter((_, i) => i !== index);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
      onChange?.(next);
    };

    const handleRemovePending = (e: React.MouseEvent, index: number) => {
      e.stopPropagation();
      setPendingUploads((prev) => {
        const target = prev[index];
        if (!target) return prev;
        if (target.status === 'uploading') {
          uploadGenerationRef.current += 1;
          return [];
        }
        return prev.filter((_, i) => i !== index);
      });
    };

    const inputClasses = cn(
      'w-full direction-auto px-3 py-2 border rounded-xl border-slate-300 bg-white text-sm text-slate-900 ring-offset-background placeholder:text-slate-400 transition-colors',
      'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-300 focus-visible:ring-offset-1 focus-visible:border-slate-400',
      FORM_CONTROL_DISABLED_SURFACE_CLASSES,
      'dark:border-slate-600 dark:bg-slate-800/50 dark:text-slate-100 dark:placeholder:text-slate-400 dark:ring-offset-slate-900 dark:focus-visible:ring-slate-500 dark:focus-visible:border-slate-400',
      'file:me-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-slate-100 file:text-slate-700',
      'hover:file:bg-slate-200 dark:file:bg-slate-700 dark:file:text-slate-200 dark:hover:file:bg-slate-600',
      error
        ? inputErrorBorderClasses
        : '',
      className
    );

    const dropZoneClasses = cn(
      'relative min-h-[160px] rounded-2xl border-2 border-dashed p-8 transition-all cursor-pointer',
      'focus-within:outline-none focus-within:ring-2 focus-within:ring-slate-400 focus-within:ring-offset-2 dark:focus-within:ring-offset-slate-900',
      dragActive
        ? 'border-slate-500 bg-slate-100/80 scale-[1.01] dark:border-slate-400 dark:bg-slate-800/60'
        : 'border-slate-300 bg-slate-50/80 hover:border-slate-400 hover:bg-slate-100/50 dark:border-slate-600 dark:bg-slate-800/40 dark:hover:border-slate-500 dark:hover:bg-slate-800/60',
      (error || sizeError) &&
        'border-red-400 bg-red-50/50 dark:border-red-500 dark:bg-red-950/20',
      disabled && 'cursor-not-allowed opacity-50 pointer-events-none'
    );

    const fieldName = config?.name || 'unknown';
    const fieldLabel = config?.label;
    const displayError = error || sizeError;

    if (!config) {
      loggingCustom(LogType.CLIENT_LOG, 'error', 'FileInput: config is required');
      return null;
    }

    const hintParts: string[] = [];
    if (acceptIsImagesOnly(acceptTypes)) {
      hintParts.push(imagesLabel);
    } else {
      const acceptHint = formatAcceptHint(acceptTypes);
      if (acceptHint) hintParts.push(acceptHint);
    }
    if (allowMultiple) {
      hintParts.push(getT(TRANSLATION_KEYS.FILE_INPUT_MULTIPLE_ALLOWED, language, defaultLang));
    }

    return (
      <div className="w-full">
        {fieldLabel && (
          <label
            htmlFor={fieldName}
            dir="ltr"
            className={getLabelClasses({ error: Boolean(displayError), required })}
          >
            {fieldLabel}
          </label>
        )}

        <input
          ref={inputRef}
          id={fieldName}
          name={fieldName}
          type="file"
          onChange={handleChange}
          onBlur={handleBlur}
          onFocus={handleFocus}
          accept={acceptTypes}
          multiple={allowMultiple}
          required={required ?? config.validation?.required ?? false}
          disabled={disabled || isUploading}
          className={useDropZone ? 'hidden' : inputClasses}
          {...props}
        />

        {useDropZone && (
          <div
            role="button"
            tabIndex={disabled || isUploading ? -1 : 0}
            aria-label={getT(TRANSLATION_KEYS.FILE_INPUT_UPLOAD_ARIA, language, defaultLang)}
            aria-busy={isUploading || undefined}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={handleZoneClick}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleZoneClick();
              }
            }}
            className={cn(dropZoneClasses, isUploading && 'pointer-events-none')}
          >
            {pendingUploads.length > 0 || selectedFiles.length > 0 ? (
              <div className="flex flex-col gap-3">
                {pendingUploads.map((item, index) => (
                  <SelectedFileCard
                    key={item.id}
                    file={item.file}
                    index={index}
                    disabled={disabled}
                    onRemove={handleRemovePending}
                    progress={item.progress}
                    status={item.status}
                    errorMessage={item.errorMessage}
                    uploadingLabel={uploadingLabel}
                    progressOfTemplate={progressOfTemplate}
                    removeLabel={removeFileLabel}
                    rtl={rtl}
                  />
                ))}
                {pendingUploads.length === 0
                  ? selectedFiles.map((file, index) => (
                      <SelectedFileCard
                        key={`${file.name}-${file.size}-${index}`}
                        file={file}
                        index={index}
                        disabled={disabled}
                        onRemove={handleRemoveFile}
                        removeLabel={removeFileLabel}
                        rtl={rtl}
                      />
                    ))
                  : null}
                {!disabled && !isUploading && pendingUploads.length === 0 && (
                  <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                    {getT(
                      allowMultiple
                        ? TRANSLATION_KEYS.FILE_INPUT_ADD_MORE
                        : TRANSLATION_KEYS.FILE_INPUT_REPLACE,
                      language,
                      defaultLang,
                    )}
                  </p>
                )}
              </div>
            ) : persistedImageSrc ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-3 rounded-lg border border-slate-200/80 bg-white/90 px-3 py-2.5 shadow-sm dark:border-slate-700 dark:bg-slate-900/80">
                  <FileImageThumbnail
                    src={persistedImageSrc}
                    alt={fieldLabel ? String(fieldLabel) : 'Image'}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {getT(TRANSLATION_KEYS.FILE_INPUT_ATTACHED, language, defaultLang)}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {getT(TRANSLATION_KEYS.FILE_INPUT_CLICK_PREVIEW, language, defaultLang)}
                    </p>
                  </div>
                  {!disabled && (
                    <button
                      type="button"
                      onClick={handleClear}
                      className="shrink-0 rounded-full p-1.5 text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-800 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                      title={removeFileLabel}
                      aria-label={removeFileLabel}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
                {!disabled && (
                  <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                    {getT(
                      allowMultiple
                        ? TRANSLATION_KEYS.FILE_INPUT_ADD_MORE
                        : TRANSLATION_KEYS.FILE_INPUT_REPLACE,
                      language,
                      defaultLang,
                    )}
                  </p>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center gap-4 py-2">
                <div className="rounded-full bg-slate-100 p-4 dark:bg-slate-800">
                  {dragActive ? (
                    <CloudUpload className="h-10 w-10 text-slate-600 dark:text-slate-300" />
                  ) : (
                    <Upload className="h-10 w-10 text-slate-600 dark:text-slate-300" />
                  )}
                </div>
                <div className="w-full max-w-md px-2 text-center" dir={rtl ? 'rtl' : 'ltr'}>
                  <p className="text-base font-medium text-slate-800 dark:text-slate-100">
                    {getT(
                      dragActive
                        ? TRANSLATION_KEYS.FILE_INPUT_DROP_ACTIVE
                        : TRANSLATION_KEYS.FILE_INPUT_DROP_IDLE,
                      language,
                      defaultLang,
                    )}
                  </p>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {getT(
                        allowMultiple
                          ? TRANSLATION_KEYS.FILE_INPUT_BROWSE_MANY
                          : TRANSLATION_KEYS.FILE_INPUT_BROWSE_ONE,
                        language,
                        defaultLang,
                      )}
                    </span>
                  </p>
                  {hintParts.length > 0 && (
                    <p className="mt-2 break-words text-xs text-slate-400 dark:text-slate-500">
                      {hintParts.join(' · ')}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {displayError && (
          <p className={errorTextClasses} role="alert">
            {displayError}
          </p>
        )}
        {maxSize && !displayError && (
          <p className="mt-1 text-end text-xs text-slate-500 dark:text-slate-400">
            {getT(TRANSLATION_KEYS.FILE_INPUT_MAX_SIZE, language, defaultLang).replace(
              '{{size}}',
              formatFileSize(maxSize),
            )}
          </p>
        )}
      </div>
    );
  }
);

FileInput.displayName = 'FileInput';
