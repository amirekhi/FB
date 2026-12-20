/**
 * Crepe image block / inline image feature config.
 * @see https://milkdown.dev/docs/api/crepe#image-block-feature
 */
import { CrepeFeature, type CrepeConfig } from '@milkdown/crepe';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/language-utils';
import { getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

export type ImageBlockFeatureConfig = NonNullable<
  NonNullable<CrepeConfig['featureConfigs']>[typeof CrepeFeature.ImageBlock]
>;

export type CreateCrepeImageBlockFeatureConfigOptions = {
  language?: string;
};

/** Persist uploads as data URLs in markdown (no dedicated image API yet). */
export async function uploadMarkdownEditorImage(file: File): Promise<string> {
  if (!file?.type?.startsWith('image/')) {
    throw new Error('Please choose an image file');
  }
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '').trim();
      if (!result) {
        reject(new Error('Failed to read image'));
        return;
      }
      resolve(result);
    };
    reader.onerror = () => {
      reject(reader.error ?? new Error('Failed to read image'));
    };
    reader.readAsDataURL(file);
  });
}

function imageBlockLabels(language?: string) {
  const lang = language || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const t = (key: string) => getT(key, lang, defaultLang);
  return {
    uploadButton:
      t(TRANSLATION_KEYS.MARKDOWN_EDITOR_IMAGE_UPLOAD) || 'Upload image',
    pasteLink:
      t(TRANSLATION_KEYS.MARKDOWN_EDITOR_IMAGE_PASTE_LINK) || 'or paste image link',
    caption:
      t(TRANSLATION_KEYS.MARKDOWN_EDITOR_IMAGE_CAPTION) || 'Add image caption…',
  };
}

export function createCrepeImageBlockFeatureConfig(
  overrides?: ImageBlockFeatureConfig,
  options?: CreateCrepeImageBlockFeatureConfigOptions,
): ImageBlockFeatureConfig {
  const labels = imageBlockLabels(options?.language);
  const onUpload = overrides?.onUpload ?? uploadMarkdownEditorImage;
  return {
    ...overrides,
    inlineUploadButton: overrides?.inlineUploadButton ?? labels.uploadButton,
    inlineUploadPlaceholderText:
      overrides?.inlineUploadPlaceholderText ?? labels.pasteLink,
    blockUploadButton: overrides?.blockUploadButton ?? labels.uploadButton,
    blockCaptionPlaceholderText:
      overrides?.blockCaptionPlaceholderText ?? labels.caption,
    blockUploadPlaceholderText:
      overrides?.blockUploadPlaceholderText ?? labels.pasteLink,
    onUpload,
    inlineOnUpload: overrides?.inlineOnUpload ?? onUpload,
    blockOnUpload: overrides?.blockOnUpload ?? onUpload,
  };
}
