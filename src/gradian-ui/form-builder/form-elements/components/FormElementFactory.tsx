// Form Element Factory Component
'use client';

import React, { useMemo, useState } from 'react';
import { componentIsLetterTemplate } from '@/gradian-ui/schema-manager/utils/field-data-source-utils';
import {
  isFieldImmutableAfterCreate,
  isImmutableFieldValueEmpty,
} from '@/gradian-ui/schema-manager/utils/immutable-after-create.util';
import dynamic from 'next/dynamic';
import { FormElementConfig, FormElementProps, ToggleGroupOption } from '../types';
import { useLanguageStore } from '@/stores/language.store';
import {
  getDefaultLanguage,
  getT,
  resolveSchemaFieldPlaceholder,
  resolveDisplayLabel,
} from '@/gradian-ui/shared/utils/translation-utils';
import { resolveDisplayedFieldLabel } from '@/gradian-ui/shared/utils/entity-system-field-label';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { cn } from '@/gradian-ui/shared/utils';
import { FormField } from '@/gradian-ui/schema-manager/types/form-schema';
import {
  SCHEMA_ACCESS_ROLE_MAPPING_CHECKLIST_GROUP_ID,
  SCHEMA_ACCESS_ROLE_MAPPING_TARGET_SCHEMA,
} from '@/gradian-ui/schema-manager/constants/schema-security.constants';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import {
  compactFieldLabelClasses,
  compactFieldLabelInnerClasses,
  fieldPlaceholderCaptionClasses,
  getLabelClasses,
} from '../utils/field-styles';
import { TextInput } from './TextInput';
import { SearchInput } from './SearchInput';
import { Textarea } from './Textarea';
import { JsonInput } from './JsonInput';
import { SurveyResponseInput } from './SurveyResponseInput';
import type { SurveyResponseInputProps } from './SurveyResponseInput';
import { YamlWithAiInput } from '@/domains/operation-research/components/YamlWithAiInput';
import { Checkbox } from './Checkbox';
import { CheckboxList } from './CheckboxList';
import { BadgeSelector } from './BadgeSelector';
import { MultiSelect } from './MultiSelect';
import { RadioGroup } from './RadioGroup';
import { RadioToggleInput } from './RadioToggleInput';
import { Select } from './Select';
import { NormalizedOption, normalizeOptionArray } from '../utils/option-normalizer';
import { ImageText } from './ImageText';
import { Button } from './Button';
import { Input } from './Input';
import { Avatar } from './Avatar';
import { ColorPicker } from './ColorPicker';
import { ShapePicker } from './ShapePicker';
import { Rating } from './Rating';
import { Badge } from './Badge';
import { Countdown } from './Countdown';
import { EmailInput } from './EmailInput';
import { URLInput } from './URLInput';
import { PhoneInput } from './PhoneInput';
import { PasswordInput } from './PasswordInput';
import { ApiKeyInput } from './ApiKeyInput';
import { NumberInput } from './NumberInput';
import { DatePickerCalendar } from './DatePickerCalendar';
import { formatLocalDateIso, parseLocalDateIso } from '@/gradian-ui/shared/utils/date-utils';
import { FileInput } from './FileInput';
import { PickerInput } from './PickerInput';
import { IconInput } from './IconInput';
import { ScheduleInput } from './ScheduleInput';
import { Toggle } from './Toggle';
import { ToggleGroup } from './ToggleGroup';
import { Switch } from './Switch';
import { UnknownControl } from './UnknownControl';
import { OTPInput } from './OTPInput';
import { NameInput } from './NameInput';
import { ListInput, listInputItemsToLabels } from './ListInput';
import { KeyValueInput } from './KeyValueInput';
import { TagInput } from './TagInput';
import { SortableSelector } from './SortableSelector';
import type { SortableSelectorItem } from './SortableSelector';
import { LanguageSelector } from './LanguageSelector';
import { ImageViewer } from './ImageViewer.lazy';
import { GalleryViewer } from './GalleryViewer.lazy';
import { VideoViewer } from './VideoViewer.lazy';
import { Slider } from './Slider';
import { SwipeButton } from './SwipeButton';
import { CouponReveal } from './CouponReveal';
import { FieldRoleSelector } from '@/gradian-ui/schema-manager/components/FieldRoleSelector';
import type { FormField as SchemaFormField } from '@/gradian-ui/schema-manager/types/form-schema';
import {
  normalizeChecklistValue,
  checklistToListInputItems,
  listInputItemsToChecklist,
  listInputItemsToChecklistForSubmit,
} from '@/gradian-ui/form-builder/form-elements/utils/checklist-value-utils';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { useDynamicFormContextStore } from '@/stores/dynamic-form-context.store';
import { fieldNeedsLiveFormContext } from '@/gradian-ui/form-builder/utils/field-needs-live-form-context.util';
import {
  findMatchingFieldThreshold,
  readFieldThresholds,
  resolveThresholdCaption,
} from '../utils/field-threshold-utils';
import { resolveThresholdColor } from '@/gradian-ui/analytics/charts/gauge/utils/threshold-colors';
import { FieldMoreInfoModal } from './FieldMoreInfoModal';
import { hasNonEmptyFieldValue } from '@/gradian-ui/form-builder/utils/resolve-field-more-info-url';
import { DEFAULT_FIELD_MORE_INFO_ICON } from '@/gradian-ui/schema-manager/utils/field-data-source-utils';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { EqmsAssessmentFormFieldProxies } from '@/domains/eqms/components/EqmsAssessmentFormFieldProxies';
import { isEvaluationSnapshotField } from '@/gradian-ui/data-display/table/components/JsonFieldViewDialog';
import { isEqmsSupportingEvidenceField } from '@/domains/eqms/utils/is-eqms-supporting-evidence-field.util';

/** Heavy inputs: load only when the field type is rendered (feature islands). */
const MarkdownInput = dynamic(
  () => import('./MarkdownInput').then((m) => ({ default: m.MarkdownInput })),
  { ssr: false },
);
const GraphInput = dynamic(
  () => import('./GraphInput').then((m) => ({ default: m.GraphInput })),
  { ssr: false },
);
const OpcDesignerInput = dynamic(
  () => import('./OpcDesignerInput').then((m) => ({ default: m.OpcDesignerInput })),
  { ssr: false },
);
const TemplateDesignerInput = dynamic(
  () => import('./TemplateDesignerInput').then((m) => ({ default: m.TemplateDesignerInput })),
  { ssr: false },
);
const WhiteboardInput = dynamic(
  () => import('./WhiteboardInput').then((m) => ({ default: m.WhiteboardInput })),
  { ssr: false },
);
const WhiteboardSceneInput = dynamic(
  () => import('./WhiteboardSceneInput').then((m) => ({ default: m.WhiteboardSceneInput })),
  { ssr: false },
);
import { BarcodeScannerInput } from './BarcodeScannerInput.lazy';
import { SignaturePad } from './SignaturePad.lazy';
const PresentationSliderInput = dynamic(
  () => import('./PresentationSliderInput').then((m) => ({ default: m.PresentationSliderInput })),
  { ssr: false },
);
const InlineChartField = dynamic(
  () => import('./InlineChartField').then((m) => ({ default: m.InlineChartField })),
  { ssr: false },
);
const FormulaField = dynamic(
  () => import('./FormulaField').then((m) => ({ default: m.FormulaField })),
  { ssr: false },
);
const RiskActionPriorityField = dynamic(
  () =>
    import('./RiskActionPriorityField').then((m) => ({
      default: m.RiskActionPriorityField,
    })),
  { ssr: false },
);
const LetterTemplateField = dynamic(
  () => import('./LetterTemplateField').then((m) => ({ default: m.LetterTemplateField })),
  { ssr: false },
);
const AiBuilderResponseViewer = dynamic(
  () => import('./AiBuilderResponseViewer').then((m) => ({ default: m.AiBuilderResponseViewer })),
  { ssr: false },
);
const AiResponseSummary = dynamic(
  () => import('./AiResponseSummary').then((m) => ({ default: m.AiResponseSummary })),
  { ssr: false },
);
const ParametricMatrix = dynamic(
  () => import('./ParametricMatrix').then((m) => ({ default: m.ParametricMatrix })),
  { ssr: false },
);
const AllocationSlider = dynamic(
  () => import('./AllocationSlider').then((m) => ({ default: m.AllocationSlider })),
  { ssr: false },
);
const AppSearchCommand = dynamic(
  () => import('./AppSearchCommand').then((m) => ({ default: m.AppSearchCommand })),
  { ssr: false },
);
// Support both config-based and field-based interfaces
export interface FormElementFactoryProps extends Omit<FormElementProps, 'config' | 'touched'> {
  config?: any;
  field?: FormField;
  touched?: boolean | boolean[];
  checked?: boolean; // For switch/checkbox components
  rows?: number; // For textarea components
  /** When true, show an annotation indicator icon after the label. */
  hasAnnotation?: boolean;
  /** Full form/entity values for resolving `{{formData.*}}` on specialized viewers. */
  formData?: Record<string, unknown>;
}

export const FormElementFactory: React.FC<FormElementFactoryProps> = (props) => {
  // Hooks must run unconditionally before any early return
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const addItemFallback = getT(TRANSLATION_KEYS.LABEL_ADD_ITEM, language, defaultLang);
  const [isMoreInfoOpen, setIsMoreInfoOpen] = useState(false);
  /** Consumed by ai-response viewer only — must not reach DOM via commonProps. */
  const formData = props.formData;

  // Support both config and field interfaces
  const isFieldInterface = !!props.field;
  
  let config: any;
  let restProps: any;
  
  if (isFieldInterface) {
    // Convert field to config format (hasAnnotation/formData consumed here, do not pass to DOM)
    const {
      field,
      value,
      error,
      touched,
      onChange,
      onBlur,
      onFocus,
      disabled,
      hasAnnotation: _hasAnnotation,
      formData: _formData,
      ...otherProps
    } = props;
    config = field;
    // Merge disabled from field.disabled with passed disabled prop
    const fieldDisabled = field?.disabled;
    const mergedDisabled = disabled || (typeof fieldDisabled === 'string' ? fieldDisabled === 'true' : Boolean(fieldDisabled)) || false;
    restProps = {
      value,
      error,
      touched,
      onChange,
      onBlur,
      onFocus,
      disabled: mergedDisabled,
      ...otherProps,
    };
    restProps.readOnly = Boolean(restProps.readOnly || field?.readonly);
    // Use validation.required
    const derivedRequired = field?.validation?.required ?? false;
    if (typeof restProps.required === 'undefined') {
      restProps.required = derivedRequired;
    }
  } else {
    // Use config directly (hasAnnotation/formData consumed here, do not pass to DOM)
    const { config: configProp, hasAnnotation: _hasAnnotation, formData: _formData, ...otherProps } = props;
    config = configProp;
    // Merge disabled from config.disabled with passed disabled prop
    const configDisabled = configProp?.disabled;
    const mergedDisabled = (otherProps as any).disabled || (typeof configDisabled === 'string' ? configDisabled === 'true' : Boolean(configDisabled)) || false;
    restProps = {
      ...otherProps,
      disabled: mergedDisabled,
      readOnly: Boolean((otherProps as any).readOnly) || Boolean((configProp as any)?.readonly),
    };
    // Use validation.required
    const derivedRequired = configProp?.validation?.required ?? false;
    if (typeof restProps.required === 'undefined') {
      restProps.required = derivedRequired;
    }
  }

  const formSchema = useDynamicFormContextStore((s) => s.formSchema);
  const needsLiveFormContext = fieldNeedsLiveFormContext(config);
  const storeFormData = useDynamicFormContextStore((s) =>
    needsLiveFormContext ? s.formData : null,
  );
  const storeUserData = useDynamicFormContextStore((s) =>
    needsLiveFormContext ? s.userData : null,
  );
  const storeReferenceData = useDynamicFormContextStore((s) =>
    needsLiveFormContext ? s.referenceData : null,
  );

  // Write-once fields (immutableAfterCreate): locked when editing a record whose value is already set.
  // Letter-template fields lock only their template (handled inside the component), not the values.
  const isImmutableAfterCreate =
    isFieldImmutableAfterCreate(config) && !componentIsLetterTemplate(config?.component);
  const storeRecordId = useDynamicFormContextStore((s) => {
    if (!isImmutableAfterCreate) return null;
    const data = s.formData as Record<string, unknown> | null;
    return (data?.id ?? data?._id ?? null) as string | number | null;
  });
  const immutableRecordId =
    (props.formData as Record<string, unknown> | undefined)?.id ?? storeRecordId;
  const immutableRecordKey = immutableRecordId ? String(immutableRecordId) : null;
  // Remember whether the stored record already had a value when it was opened, so picking a value
  // on an empty field does not lock it mid-edit.
  const [immutableSnapshot, setImmutableSnapshot] = useState<{
    recordKey: string;
    hadValue: boolean;
  } | null>(null);
  if (
    isImmutableAfterCreate &&
    immutableRecordKey &&
    immutableSnapshot?.recordKey !== immutableRecordKey
  ) {
    setImmutableSnapshot({
      recordKey: immutableRecordKey,
      hadValue: !isImmutableFieldValueEmpty(restProps.value),
    });
  }
  const immutableHadValue =
    immutableSnapshot?.recordKey === immutableRecordKey
      ? immutableSnapshot?.hadValue === true
      : !isImmutableFieldValueEmpty(restProps.value);
  if (isImmutableAfterCreate && immutableRecordKey && immutableHadValue) {
    restProps.disabled = true;
  }

  const validationForThreshold = useMemo(() => {
    if (!config?.validation || typeof config.validation !== 'object') return {};
    return config.validation as Record<string, unknown>;
  }, [config?.validation]);

  const thresholdCaptionBlock = useMemo(() => {
    if (!config || (config as { inactive?: boolean }).inactive === true) return null;
    const thresholds = readFieldThresholds(validationForThreshold);
    if (!thresholds.length) return null;
    const context = {
      formData: (formData ?? storeFormData) as Record<string, unknown> | undefined,
      formSchema,
      userData: storeUserData,
      referenceData: storeReferenceData,
    };
    const match = findMatchingFieldThreshold(restProps.value, thresholds, context);
    if (!match) return null;
    const text = resolveThresholdCaption(match, context);
    if (!text) return null;
    return (
      <p
        className={fieldPlaceholderCaptionClasses}
        dir="auto"
        style={{ color: resolveThresholdColor(match.color) }}
      >
        {text}
      </p>
    );
  }, [
    config,
    validationForThreshold,
    restProps.value,
    formData,
    formSchema,
    storeFormData,
    storeUserData,
    storeReferenceData,
    language,
  ]);

  if (!config) {
    loggingCustom(LogType.CLIENT_LOG, 'error', `FormElementFactory: config or field is required ${JSON.stringify(props)}`);
    return null;
  }

  // Skip inactive fields (don't render them)
  if ((config as any).inactive === true) {
    return null;
  }

  // Resolve label and schema placeholder from field translations (by current language).
  // Default: schema `placeholder` is a caption under the control (not the HTML placeholder).
  // Use control placeholder when:
  // - caller sets `label: ''` (compact footer / external label), or
  // - `metadata.inputPlaceholder` / `useInputPlaceholder` is set.
  const labelRenderedExternally = config.label === '';
  const metadataInputPlaceholder =
    typeof (config as any)?.metadata?.inputPlaceholder === 'string'
      ? String((config as any).metadata.inputPlaceholder).trim()
      : '';
  const forceInputPlaceholder =
    labelRenderedExternally ||
    (config as any)?.useInputPlaceholder === true ||
    metadataInputPlaceholder.length > 0;
  const hideCompactPlaceholderLabel =
    (config as any)?.hideCompactPlaceholderLabel === true ||
    (config as any)?.metadata?.hideCompactPlaceholderLabel === true;
  const isWhiteboardSceneField =
    config?.name === 'whiteboardJson' ||
    (config as any)?.component === 'whiteboard-scene' ||
    config?.type === 'whiteboard-scene';
  // Entity code/type/category/reference always recompute from current language + schema
  // singular name so stale English strings (e.g. "Equipment Type") do not stick after switch.
  const schemaResolvedLabel = labelRenderedExternally
    ? ''
    : resolveDisplayedFieldLabel(config, formSchema ?? null, language, defaultLang);
  // Prefer app translation so stale live-schema labels like "Whiteboard JSON" are replaced.
  const resolvedLabel = labelRenderedExternally
    ? ''
    : isWhiteboardSceneField
      ? getT(TRANSLATION_KEYS.WHITEBOARD_FIELD_LABEL, language, defaultLang)
      : schemaResolvedLabel;
  const whiteboardScenePlaceholder = isWhiteboardSceneField
    ? getT(TRANSLATION_KEYS.WHITEBOARD_SCENE_PLACEHOLDER, language, defaultLang)
    : '';
  // Keep caption empty for whiteboard-scene (placeholder lives inside the control).
  const resolvedPlaceholder = isWhiteboardSceneField
    ? ''
    : resolveSchemaFieldPlaceholder(config, language, defaultLang);
  const inputPlaceholderText =
    metadataInputPlaceholder ||
    (forceInputPlaceholder ? resolvedPlaceholder : '') ||
    '';
  config = {
    ...config,
    label: labelRenderedExternally ? '' : (resolvedLabel ?? config.label),
    // Keep schema placeholder off child config unless used as input placeholder.
    // For whiteboard-scene, pass translated placeholder into the control itself.
    placeholder: isWhiteboardSceneField
      ? whiteboardScenePlaceholder
      : inputPlaceholderText || undefined,
  };

  // Textarea owns its label so it can place copy/voice/enhance on the same row (end side).
  // Switch owns its label so icon + label + control stay on one row (same as ForceSwitch).
  // Pickers with allowNotApplicable own their label so field label + N.A. switch share one row.
  const elementTypeEarlyRaw = (config as any).component || config.type;
  // whiteboards.whiteboardJson must use designer/viewer UX even if schema still says "json".
  const elementTypeEarly =
    isWhiteboardSceneField ||
    (config?.name === 'whiteboardJson' &&
      (elementTypeEarlyRaw === 'json' || elementTypeEarlyRaw === 'whiteboard-scene'))
      ? 'whiteboard-scene'
      : elementTypeEarlyRaw;
  const textareaOwnsLabel = elementTypeEarly === 'textarea';
  const switchOwnsLabel = elementTypeEarly === 'switch';
  const allowNotApplicable =
    (config as any)?.allowNotApplicable === true ||
    (config as any)?.validation?.allowNotApplicable === true;
  const isPickerElement =
    elementTypeEarly === 'picker' ||
    elementTypeEarly === 'multi-select' ||
    elementTypeEarly === 'multiselect' ||
    elementTypeEarly === 'popup-picker';
  const pickerOwnsLabel = isPickerElement && allowNotApplicable;
  const allocationSliderOwnsLabel =
    elementTypeEarly === 'allocation-slider' ||
    elementTypeEarly === 'allocationSlider' ||
    elementTypeEarly === 'allocationslider';
  const childOwnsLabel =
    textareaOwnsLabel || switchOwnsLabel || pickerOwnsLabel || allocationSliderOwnsLabel;
  const configForChild = {
    ...config,
    label: childOwnsLabel ? (resolvedLabel ?? config.label ?? '') : '',
    placeholder: isWhiteboardSceneField
      ? whiteboardScenePlaceholder
      : inputPlaceholderText || undefined,
    metadata: {
      ...(((config as any).metadata as Record<string, unknown> | undefined) ?? {}),
      ...(inputPlaceholderText ? { inputPlaceholder: inputPlaceholderText } : {}),
      ...(resolvedLabel ? { resolvedFieldLabel: resolvedLabel } : {}),
    },
  };
  const validationConfig = (config?.validation && typeof config.validation === 'object'
    ? config.validation
    : {}) as Record<string, unknown>;
  const mergedComponentOptions = { ...validationConfig };

  const hasAnnotation = props.hasAnnotation ?? false;
  const moreInfoConfig = (config as FormField | undefined)?.moreInfo;
  const moreInfoUrl = typeof moreInfoConfig?.url === 'string' ? moreInfoConfig.url.trim() : '';
  const showMoreInfoButton =
    Boolean(moreInfoUrl) && hasNonEmptyFieldValue(restProps.value);
  const moreInfoIconName =
    moreInfoConfig?.icon?.trim() || DEFAULT_FIELD_MORE_INFO_ICON;
  const moreInfoButtonLabel =
    resolveDisplayLabel(moreInfoConfig?.label, language, defaultLang) ||
    resolvedLabel ||
    'More info';

  const labelBlock = resolvedLabel ? (
    <div className="mb-2 flex w-full items-center gap-2">
      <label
        htmlFor={config.name}
        className={cn(
          getLabelClasses({
            required:
              restProps.required ??
              (config as any).validation?.required,
            error: Boolean(restProps.error),
          }),
          'mb-0 min-w-0 flex-1',
        )}
        data-annotation-label="true"
      >
        <span className="inline-flex max-w-full items-center gap-1">
          <span className="truncate">{resolvedLabel}</span>
          {hasAnnotation && (
            <span
              className="inline-flex items-center justify-center h-4 min-w-4 px-1 rounded-full bg-slate-700 text-white dark:bg-slate-300 dark:text-slate-900 text-[10px] font-semibold shadow-sm ring-1 ring-slate-800/30 dark:ring-slate-100/40"
              aria-label="Has annotation"
              title="Has annotation"
            >
              ✎
            </span>
          )}
        </span>
      </label>
      {showMoreInfoButton && (
        <TooltipProvider delayDuration={300}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className={cn(
                  'ms-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
                  'bg-sky-50 text-sky-600 ring-1 ring-sky-200/80',
                  'transition-all duration-200 hover:scale-105 hover:bg-sky-100 hover:text-sky-700 hover:ring-sky-300',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-1',
                  'dark:bg-sky-950/50 dark:text-sky-300 dark:ring-sky-800/60 dark:hover:bg-sky-900/70 dark:hover:text-sky-200',
                )}
                aria-label={moreInfoButtonLabel}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsMoreInfoOpen(true);
                }}
              >
                <IconRenderer iconName={moreInfoIconName} className="h-3.5 w-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-xs">
              {moreInfoButtonLabel}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
    </div>
  ) : null;

  const compactInputLabelBlock =
    forceInputPlaceholder &&
    inputPlaceholderText &&
    !resolvedLabel &&
    !hideCompactPlaceholderLabel ? (
      <label
        htmlFor={config.name}
        className={cn(
          compactFieldLabelClasses,
          restProps.error && 'text-red-700 dark:text-red-400',
        )}
        title={inputPlaceholderText}
      >
        <span className={compactFieldLabelInnerClasses}>
          {(config as any)?.icon ? (
            <IconRenderer iconName={(config as any).icon} className="h-3.5 w-3.5 shrink-0 opacity-80" />
          ) : null}
          <span className="truncate">{inputPlaceholderText}</span>
        </span>
      </label>
    ) : null;

  const placeholderCaptionBlock =
    !forceInputPlaceholder && resolvedPlaceholder ? (
    <p className={fieldPlaceholderCaptionClasses} dir="auto">
      {resolvedPlaceholder}
    </p>
  ) : null;

  // Use component if available, otherwise fall back to type
  const elementType = elementTypeEarly;
  const isKeyValueElement =
    elementType === 'key-value' ||
    elementType === 'key-value-input' ||
    elementType === 'keyValue' ||
    elementType === 'keyvalueinput' ||
    elementType === 'parametric-matrix' ||
    elementType === 'parametricmatrix';
  const isAllocationSliderElement =
    elementType === 'allocation-slider' ||
    elementType === 'allocationSlider' ||
    elementType === 'allocationslider';
  
  // Extract canCopy from config or restProps if it exists
  const canCopy = Boolean((config as any)?.canCopy ?? (restProps as any)?.canCopy ?? false);
  
  // Extract enableVoiceInput from config or restProps if it exists
  const enableVoiceInput = Boolean((config as any)?.enableVoiceInput ?? (restProps as any)?.enableVoiceInput ?? false);

  // Extract aiAgentId from config or restProps; for textarea/markdown default to professional-writing
  const aiAgentId = (config as any)?.aiAgentId ?? (restProps as any)?.aiAgentId;
  
  // Extract loadingTextSwitches from restProps if it exists
  const loadingTextSwitches = (restProps as any)?.loadingTextSwitches;

  // Extract enableCalculatorInput from config or restProps (for number input)
  const enableCalculatorInput = Boolean((config as any)?.enableCalculatorInput ?? (restProps as any)?.enableCalculatorInput ?? false);
  
  // Remove non-DOM props before spreading to inputs (hasAnnotation/formData must not reach DOM)
  const {
    canCopy: _canCopy,
    enableVoiceInput: _enableVoiceInput,
    loadingTextSwitches: _loadingTextSwitches,
    enableCalculatorInput: _enableCalculatorInput,
    hasAnnotation: _hasAnnotationRest,
    formData: _formDataRest,
    ...restPropsWithoutExtras
  } = restProps;

  // Generic per-field extra props bag from config; this lets us avoid
  // touching the factory every time we add a new component-level prop.
  const extraProps = (config as any)?.extraProps ?? {};

  // Common props to pass to all form elements
  const commonProps = {
    ...restPropsWithoutExtras,
    // extraProps are merged last so they can intentionally override
    // defaults from restProps when needed (e.g. custom handlers/flags).
    ...extraProps,
  };

  const renderElement = () => {
    switch (elementType) {
      case 'text':
        return (
          <TextInput
            config={configForChild}
          {...commonProps}
          canCopy={canCopy}
          allowTranslation={(config as any)?.allowTranslation}
          language={language}
          defaultLanguage={defaultLang}
        />
      );

      case 'search-input':
        return (
          <SearchInput
            config={configForChild}
            {...commonProps}
          />
        );

      case 'app-search-command':
      case 'appSearchCommand':
        return <AppSearchCommand config={configForChild} className={commonProps.className} />;
    
      case 'email':
        return <EmailInput config={configForChild} {...commonProps} canCopy={canCopy} />;
    
      case 'url':
        return (
          <URLInput
            config={configForChild}
            {...commonProps}
            canCopy={canCopy}
            showAvatar={(config as any)?.role === 'avatar'}
          />
        );
    
      case 'phone':
      case 'tel':
        return <PhoneInput config={configForChild} {...commonProps} canCopy={canCopy} />;
    
      case 'password':
        return <PasswordInput config={configForChild} {...commonProps} formData={formData} />;

      case 'apiKey':
        return (
          <ApiKeyInput
            config={configForChild}
            {...commonProps}
            canCopy={canCopy}
            formData={formData}
          />
        );

      case 'name':
        return (
          <NameInput
            config={configForChild}
            {...commonProps}
            canCopy={canCopy}
            isCustomizable={(restProps as any)?.isCustomizable ?? (config as any)?.isCustomizable}
            customMode={(restProps as any)?.customMode ?? (config as any)?.customMode}
            defaultCustomMode={(restProps as any)?.defaultCustomMode ?? (config as any)?.defaultCustomMode}
            onCustomModeChange={(restProps as any)?.onCustomModeChange ?? (config as any)?.onCustomModeChange}
            customizeDisabled={(restProps as any)?.customizeDisabled ?? (config as any)?.customizeDisabled}
            helperText={(restProps as any)?.helperText ?? (config as any)?.helperText}
            defaultCase={(restProps as any)?.defaultCase ?? (config as any)?.defaultCase}
            sourceValue={(restProps as any)?.sourceValue ?? (config as any)?.sourceValue}
            sourceLabel={(restProps as any)?.sourceLabel}
            formData={formData}
            formSchema={(props as any).formSchema}
          />
        );

      case 'barcode-scanner':
      case 'barcodeScanner': {
        return (
          <BarcodeScannerInput
            config={configForChild}
            value={restProps.value ?? null}
            onChange={restProps.onChange}
            onBlur={restProps.onBlur}
            onFocus={restProps.onFocus}
            error={restProps.error}
            disabled={restProps.disabled}
            required={restProps.required ?? config?.validation?.required ?? false}
            className={restProps.className}
          />
        );
      }

      case 'graph': {
        return (
          <GraphInput
            config={configForChild}
            value={restProps.value ?? null}
            onChange={restProps.onChange}
            onBlur={restProps.onBlur}
            onFocus={restProps.onFocus}
            error={restProps.error}
            disabled={restProps.disabled}
            required={restProps.required ?? config?.validation?.required ?? false}
            className={restProps.className}
          />
        );
      }

      case 'opc-designer': {
        return (
          <OpcDesignerInput
            config={configForChild}
            value={restProps.value ?? null}
            onChange={restProps.onChange}
            onBlur={restProps.onBlur}
            onFocus={restProps.onFocus}
            error={restProps.error}
            disabled={restProps.disabled}
            required={restProps.required ?? config?.validation?.required ?? false}
            className={restProps.className}
          />
        );
      }

      case 'template-designer': {
        return (
          <TemplateDesignerInput
            config={configForChild}
            value={restProps.value ?? null}
            onChange={restProps.onChange}
            onBlur={restProps.onBlur}
            onFocus={restProps.onFocus}
            error={restProps.error}
            disabled={restProps.disabled}
            required={restProps.required ?? config?.validation?.required ?? false}
            className={restProps.className}
          />
        );
      }

      case 'whiteboard': {
        return (
          <WhiteboardInput
            config={configForChild}
            value={restProps.value ?? null}
            onChange={restProps.onChange}
            onBlur={restProps.onBlur}
            onFocus={restProps.onFocus}
            error={restProps.error}
            disabled={restProps.disabled}
            required={restProps.required ?? config?.validation?.required ?? false}
            className={restProps.className}
          />
        );
      }

      case 'whiteboard-scene': {
        return (
          <WhiteboardSceneInput
            config={configForChild}
            value={restProps.value ?? null}
            onChange={restProps.onChange}
            onBlur={restProps.onBlur}
            onFocus={restProps.onFocus}
            error={restProps.error}
            disabled={restProps.disabled}
            required={restProps.required ?? config?.validation?.required ?? false}
            className={restProps.className}
          />
        );
      }

      case 'presentation-slider': {
        const psOpts = mergedComponentOptions as Record<string, unknown>;
        return (
          <PresentationSliderInput
            config={configForChild}
            value={restProps.value ?? null}
            onChange={restProps.onChange}
            error={restProps.error}
            disabled={restProps.disabled}
            required={restProps.required ?? config?.validation?.required ?? false}
            className={restProps.className}
            showToolbar={psOpts.showToolbar !== false}
            showPageNavigation={psOpts.showPageNavigation !== false}
            allowFullscreen={psOpts.allowFullscreen !== false}
            heightClassName={
              typeof psOpts.heightClassName === 'string' ? psOpts.heightClassName : undefined
            }
          />
        );
      }

      case 'otp':
      case 'otp-input':
        return (
          <OTPInput
            config={configForChild}
          value={restProps.value}
          onChange={restProps.onChange}
          disabled={restProps.disabled}
          error={restProps.error}
          required={restProps.required}
          className={restProps.className}
          resendDuration={config.resendDuration}
          resendButtonLabel={config.resendButtonLabel}
          autoStartTimer={config.autoStartTimer}
          onResend={config.onResend}
          maxLength={config.maxLength || config.length}
          separatorIndex={config.separatorIndex}
        />
      );
    
      case 'number':
        const numberConfig = {
          ...configForChild,
          ...mergedComponentOptions,
        };
        return <NumberInput config={numberConfig} {...commonProps} canCopy={canCopy} enableCalculatorInput={enableCalculatorInput} />;

      case 'slider': {
        const sliderField = {
          ...(config as any),
          ...mergedComponentOptions,
        };
        const sliderMin = sliderField.min ?? 0;
        const sliderMax = sliderField.max ?? 100;
        const sliderStep = sliderField.step ?? 1;
        const sliderStepType = sliderField.stepType ?? 'default';
        const sliderShowMarkers = Boolean(sliderField.showMarkers);
        return (
          <Slider
            config={configForChild}
          min={sliderMin}
          max={sliderMax}
          step={sliderStep}
          stepType={sliderStepType}
          showMarkers={sliderShowMarkers}
          value={restProps.value}
          onChange={restProps.onChange}
          onBlur={restProps.onBlur}
          onFocus={restProps.onFocus}
          error={restProps.error}
          disabled={restProps.disabled}
          className={restProps.className}
          />
        );
      }
    
      case 'select':
      // Convert options to SelectOption[] format if they have icon/color
      const selectOptions = config.options
        ?.filter((opt: any) => opt?.id)
        .map((opt: any) => ({
          ...opt,
          id: String(opt.id),
        value: opt.value,
        label: opt.label,
        disabled: opt.disabled,
        icon: opt.icon,
        color: opt.color,
        category: opt.category,
      }));

      const handleSelectNormalizedChange = (selection: NormalizedOption[]) => {
        if (restProps.onChange) {
          (restProps.onChange as any)(selection);
        }
      };
      
        return (
          <Select
            config={configForChild}
            value={restProps.value}
            onChange={restProps.onChange}
            onNormalizedChange={handleSelectNormalizedChange}
            disabled={restProps.disabled}
            options={selectOptions}
            schemaId={(config as any)?.schemaId}
            sourceUrl={(config as any)?.sourceUrl}
            queryParams={(config as any)?.queryParams}
            transform={(config as any)?.transform}
            sortType={(config as any)?.sortType}
            columnMap={(config as any)?.columnMap}
            size={(config as any)?.size || 'md'}
            className={restProps.className}
            error={restProps.error}
            required={config.validation?.required ?? false}
            allowNotApplicable={
              (config as any)?.allowNotApplicable === true ||
              (config as any)?.validation?.allowNotApplicable === true
            }
            placeholder={
              inputPlaceholderText ||
              configForChild.placeholder ||
              undefined
            }
            truncateOptionLabels={(config as any)?.truncateOptionLabels === true}
          />
        );
    
      case 'multi-select-legacy':
      // Debug: Verify component type is being matched
      if (process.env.NODE_ENV === 'development') {
        loggingCustom(LogType.CLIENT_LOG, 'log', `[FormElementFactory] Rendering MultiSelect component ${JSON.stringify({
          elementType,
          hasOptions: !!config.options,
          optionsCount: config.options?.length || 0,
        })}`);
      }
        return (
          <MultiSelect
            config={configForChild}
            value={restProps.value}
            onChange={restProps.onChange}
            placeholder={configForChild.placeholder}
            error={restProps.error}
          required={config.validation?.required ?? false}
          disabled={restProps.disabled}
          className={restProps.className}
          options={config.options}
          schemaId={config.schemaId}
          sourceUrl={config.sourceUrl}
          queryParams={config.queryParams}
          transform={config.transform}
          sortType={config.sortType}
          columnMap={config.columnMap}
          maxCount={config.maxCount || config.maxSelections}
          variant="default"
        />
      );
    
    case 'textarea': {
      // Dynamically adjust textarea rows based on content, unless an explicit rows value is provided
      const explicitRows =
        (config as any)?.rows ?? (restProps as any)?.rows ?? undefined;

      const value = restProps.value;
      const hasValue =
        typeof value === 'string'
          ? value.trim().length > 0
          : value !== undefined && value !== null;

      // Count visible lines in the current value (for strings)
      const lineCount =
        typeof value === 'string'
          ? value.split('\n').length
          : 0;

      // Default to 5 rows when empty.
      // Only expand to 8 rows when there is content AND more than 8 lines,
      // otherwise keep the smaller default height.
      const resolvedRows =
        explicitRows !== undefined
          ? explicitRows
          : hasValue && lineCount > 8
            ? 8
            : 5;

      return (
        <Textarea
          config={configForChild}
          {...commonProps}
          canCopy={Boolean((config as any)?.canCopy ?? (restProps as any)?.canCopy ?? true)}
          allowTranslation={(config as any)?.allowTranslation}
          language={language}
          defaultLanguage={defaultLang}
          aiAgentId={aiAgentId ?? 'professional-writing'}
          enableVoiceInput={enableVoiceInput}
          loadingTextSwitches={loadingTextSwitches}
          labelClassName={(restProps as any)?.labelClassName}
          rows={resolvedRows}
        />
      );
    }
    
    case 'json': {
      if (isEvaluationSnapshotField(config)) {
        const resolvedFormData = (formData ?? storeFormData) as
          | Record<string, unknown>
          | undefined;
        return (
          <EqmsAssessmentFormFieldProxies
            field={config as Record<string, unknown>}
            value={restProps.value}
            onChange={restProps.onChange}
            formData={resolvedFormData}
            schema={formSchema}
            readOnly={Boolean(restProps.readOnly || restProps.disabled)}
            className={restProps.className}
          />
        );
      }

      // Dynamically adjust rows based on content, unless an explicit rows value is provided
      const explicitRows =
        (config as any)?.rows ?? (restProps as any)?.rows ?? undefined;

      const value = restProps.value;
      const hasValue =
        typeof value === 'string'
          ? value.trim().length > 0
          : value !== undefined && value !== null;

      // Count visible lines in the current value (for strings)
      const lineCount =
        typeof value === 'string'
          ? value.split('\n').length
          : 0;

      // Default to 12 rows for JSON (more than textarea since JSON is usually longer)
      // Only expand to 20 rows when there is content AND more than 20 lines,
      // otherwise keep the smaller default height.
      const resolvedRows =
        explicitRows !== undefined
          ? explicitRows
          : hasValue && lineCount > 20
            ? 20
            : 12;

      return (
        <JsonInput 
          config={configForChild} 
          {...commonProps} 
          canCopy={canCopy}
          rows={resolvedRows}
        />
      );
    }

    case 'survey-response': {
      const resolvedFormData = (formData ?? storeFormData) as Record<string, unknown> | undefined;
      return (
        <SurveyResponseInput
          value={restProps.value}
          onChange={restProps.onChange}
          disabled={Boolean(restProps.disabled || restProps.readOnly)}
          formData={resolvedFormData}
          config={config as SurveyResponseInputProps['config']}
          className={restProps.className}
        />
      );
    }

    case 'yaml-with-ai': {
      const resolvedFormData = (formData ?? storeFormData) as Record<string, unknown> | undefined;
      const algorithmFromForm = resolvedFormData?.algorithm ?? resolvedFormData?.algorithmId;
      const algorithmId =
        (typeof algorithmFromForm === 'string' && algorithmFromForm.trim()
          ? algorithmFromForm
          : null) ||
        (config as any)?.algorithmId ||
        (config as any)?.extraProps?.algorithmId ||
        'floor_optimizer';
      return (
        <YamlWithAiInput
          value={typeof restProps.value === 'string' ? restProps.value : ''}
          onChange={restProps.onChange}
          disabled={restProps.disabled}
          algorithmId={algorithmId}
          rows={(config as any)?.rows ?? 16}
        />
      );
    }

    case 'ai-response': {
      const extraProps = ((config as any)?.extraProps ?? {}) as Record<string, string | undefined>;
      return (
        <AiBuilderResponseViewer
          response={restProps.value}
          formData={formData}
          outputFormatTemplate={extraProps.outputFormat}
          agentIdTemplate={extraProps.agentId}
          tokenUsageTemplate={extraProps.tokenUsage}
          durationTemplate={extraProps.duration}
          costTemplate={extraProps.cost}
          className={restProps.className}
        />
      );
    }

    case 'ai-response-summary': {
      const extraProps = ((config as any)?.extraProps ?? {}) as Record<string, unknown>;
      const agentId =
        String(extraProps.agentId ?? (config as any)?.agentId ?? '').trim() ||
        String(aiAgentId ?? '').trim();
      const ragUrls = (extraProps.ragUrls ?? extraProps.preloadRoutes) as
        | string
        | string[]
        | undefined;
      const initialBody =
        extraProps.initialBody && typeof extraProps.initialBody === 'object'
          ? (extraProps.initialBody as Record<string, unknown>)
          : {
              ...(extraProps.summary !== undefined ? { summary: Boolean(extraProps.summary) } : {}),
              ...(typeof extraProps.data === 'string' ? { data: extraProps.data } : {}),
            };
      return (
        <AiResponseSummary
          agentId={agentId}
          ragUrls={ragUrls as any}
          formData={(formData ?? storeFormData) as Record<string, unknown> | undefined}
          initialBody={Object.keys(initialBody).length > 0 ? initialBody : undefined}
          userPrompt={
            typeof extraProps.userPrompt === 'string' ? extraProps.userPrompt : undefined
          }
          title={typeof extraProps.title === 'string' ? extraProps.title : undefined}
          description={
            typeof extraProps.description === 'string' ? extraProps.description : undefined
          }
          runType={extraProps.runType === 'manual' ? 'manual' : 'automatic'}
          loadingTexts={
            Array.isArray(extraProps.loadingTexts) ? (extraProps.loadingTexts as string[]) : undefined
          }
          loadingTranslationKeys={
            Array.isArray(extraProps.loadingTranslationKeys)
              ? (extraProps.loadingTranslationKeys as string[])
              : undefined
          }
          className={restProps.className}
        />
      );
    }
    
    case 'markdown-input':
    case 'markdown':
      return (
        <MarkdownInput 
          config={configForChild} 
          {...commonProps} 
          canCopy={canCopy} 
          aiAgentId={aiAgentId ?? 'professional-writing'}
          enableVoiceInput={enableVoiceInput} 
          loadingTextSwitches={loadingTextSwitches}
          rows={(config as any)?.rows || (restProps as any)?.rows || 5}
        />
      );
    
    case 'checkbox':
      return <Checkbox config={configForChild} {...commonProps} />;
    
    case 'checkbox-list':
      return <CheckboxList config={configForChild} options={config.options || []} showSelectAll={config.showSelectAll} {...commonProps} />;

    case 'badge-selector':
      return (
        <BadgeSelector
          config={configForChild}
          options={config.options || []}
          allowMultiple={config.allowMultiple ?? config.allowMultiselect ?? config.metadata?.allowMultiselect}
          sourceUrl={config.sourceUrl}
          queryParams={config.queryParams}
          transform={config.transform}
          {...commonProps}
        />
      );

    case 'field-role-selector':
    case 'fieldroleselector':
      return (
        <FieldRoleSelector
          hideLabel
          enableSearch
          value={
            typeof commonProps.value === 'string' && commonProps.value
              ? (commonProps.value as SchemaFormField['role'])
              : undefined
          }
          onChange={(role) => commonProps.onChange?.(role ?? '')}
          field={{
            id: String(configForChild.name ?? 'field'),
            name: String(configForChild.name ?? 'field'),
          }}
          disabled={Boolean(commonProps.disabled || commonProps.readOnly)}
          config={configForChild}
        />
      );

    case 'switch': {
      // Filter out touched and other non-DOM props from commonProps
      const { touched, ...switchProps } = commonProps;
      const compactFromField = Boolean((config as { compact?: boolean }).compact);
      return (
        <Switch
          config={configForChild}
          {...switchProps}
          compact={Boolean(switchProps.compact) || compactFromField}
          checked={restProps.checked}
          required={
            restProps.required ??
            config.validation?.required ??
            false
          }
        />
      );
    }

    case 'toggle': {
      const { touched: _toggleTouched, ...toggleProps } = commonProps;
      return (
        <Toggle
          config={configForChild}
          {...toggleProps}
          required={
            restProps.required ??
            config.validation?.required ??
            false
          }
        />
      );
    }

    case 'toggle-group': {
      const toggleGroupOptions: ToggleGroupOption[] = normalizeOptionArray(
        (restProps as any).options ?? config.options ?? []
      ).map((option) => ({
        id: option.id,
        label: option.label ?? option.id,
        icon: option.icon,
        color: option.color,
        disabled: option.disabled,
      }));

      const handleToggleGroupChange = (selection: NormalizedOption[]) => {
        restProps.onChange?.(selection);
      };

      const resolvedType =
        (config.selectionType ||
          config.selectionMode ||
          config.mode ||
          (config.multiple ? 'multiple' : undefined)) ??
        undefined;

      return (
        <ToggleGroup
          config={configForChild}
          value={restProps.value}
          defaultValue={(restProps as any).defaultValue}
          disabled={restProps.disabled}
          readOnly={restProps.readOnly}
          error={restProps.error}
          onBlur={restProps.onBlur}
          onFocus={restProps.onFocus}
          className={restProps.className}
          required={
            restProps.required ??
            config.validation?.required ??
            false
          }
          options={toggleGroupOptions}
          type={resolvedType}
          orientation={config.orientation}
          selectionBehavior={config.selectionBehavior}
          onNormalizedChange={handleToggleGroupChange}
        />
      );
    }
    
    case 'radio':
      const radioOptions = (config.options || [])
        .filter((opt: any) => opt?.id)
        .map((opt: any) => ({
          ...opt,
          id: String(opt.id),
        }));
      return <RadioGroup config={configForChild} options={radioOptions} {...commonProps} />;

    case 'radio-toggle':
      return <RadioToggleInput config={configForChild} {...commonProps} />;
    
    case 'date':
    case 'date-input': 
    case 'date-picker-calendar': {
      const rawValue = restProps.value;
      const dateValue =
        rawValue && typeof rawValue === 'string'
          ? parseLocalDateIso(rawValue)
          : rawValue instanceof Date
            ? rawValue
            : undefined;
      const minDateRaw = (validationConfig.min ?? (config as any).min) as string | number | undefined;
      const minDate =
        minDateRaw != null && minDateRaw !== ''
          ? parseLocalDateIso(String(minDateRaw))
          : undefined;
      const maxDateRaw = (validationConfig.max ?? (config as any).max) as string | number | undefined;
      const maxDate =
        maxDateRaw != null && maxDateRaw !== ''
          ? parseLocalDateIso(String(maxDateRaw))
          : undefined;
      return (
        <DatePickerCalendar
          mode="single"
          timeInput={false}
          showApply={true}
          showToday={true}
          value={dateValue ?? null}
          onChange={(value) => {
            const next = value instanceof Date ? formatLocalDateIso(value) : '';
            restProps.onChange?.(next);
          }}
          label={configForChild?.label}
          placeholder={configForChild?.placeholder}
          error={restProps.error}
          disabled={restProps.disabled}
          required={restProps.required ?? config?.validation?.required ?? false}
          className={restProps.className}
          id={config?.name}
          minDate={minDate}
          maxDate={maxDate}
          showPresets={true}
          allowChangeCalendar={true}
        />
      );
    }

    case 'datetime-local':
    case 'datetime-input':
    case 'datetime-picker-calendar':
    case 'datetime': {
      const rawValue = restProps.value;
      const dateValue =
        rawValue && typeof rawValue === 'string'
          ? parseLocalDateIso(rawValue)
          : rawValue instanceof Date
            ? rawValue
            : undefined;
      const minDateRaw = (validationConfig.min ?? (config as any).min) as string | number | undefined;
      const minDate =
        minDateRaw != null && minDateRaw !== ''
          ? parseLocalDateIso(String(minDateRaw))
          : undefined;
      const maxDateRaw = (validationConfig.max ?? (config as any).max) as string | number | undefined;
      const maxDate =
        maxDateRaw != null && maxDateRaw !== ''
          ? parseLocalDateIso(String(maxDateRaw))
          : undefined;
      return (
        <DatePickerCalendar
          mode="single"
          timeInput={true}
          showApply={true}
          showToday={true}
          value={dateValue ?? null}
          onChange={(value) => {
            if (value instanceof Date) {
              restProps.onChange?.(value.toISOString());
            } else {
              restProps.onChange?.('');
            }
          }}
          label={configForChild?.label}
          placeholder={configForChild?.placeholder}
          error={restProps.error}
          disabled={restProps.disabled}
          required={restProps.required ?? config?.validation?.required ?? false}
          className={restProps.className}
          id={config?.name}
          minDate={minDate}
          maxDate={maxDate}
          allowChangeCalendar={true}
        />
      );
    }
    
    case 'file':
    case 'file-input': {
      const fileConfig = { ...configForChild, ...mergedComponentOptions };
      return <FileInput config={fileConfig} {...commonProps} />;
    }

    case 'image':
    case 'image-input': {
      const imageConfig = {
        ...configForChild,
        ...mergedComponentOptions,
        accept:
          (mergedComponentOptions as { accept?: string })?.accept ??
          (configForChild as { accept?: string })?.accept ??
          'image/*',
        enableDragAndDrop:
          (mergedComponentOptions as { enableDragAndDrop?: boolean })?.enableDragAndDrop ??
          (configForChild as { enableDragAndDrop?: boolean })?.enableDragAndDrop ??
          true,
        multiple:
          (mergedComponentOptions as { multiple?: boolean })?.multiple ??
          (configForChild as { multiple?: boolean })?.multiple ??
          true,
      };
      return (
        <FileInput
          config={imageConfig}
          {...commonProps}
          accept={imageConfig.accept}
          multiple={imageConfig.multiple}
        />
      );
    }
    
    case 'picker':
    case 'multi-select':
    case 'multiselect':
    case 'popup-picker':
      return (
        <PickerInput
          config={configForChild}
          {...commonProps}
          allowNotApplicable={allowNotApplicable}
        />
      );
    
    case 'icon':
      return <IconInput config={configForChild} {...commonProps} canCopy={canCopy} />;

    case 'schedule':
    case 'cron-schedule':
    case 'cron':
      return (
        <ScheduleInput
          config={configForChild}
          value={typeof restProps.value === 'string' || (restProps.value && typeof restProps.value === 'object')
            ? restProps.value
            : ''}
          onChange={restProps.onChange}
          onBlur={restProps.onBlur}
          onFocus={restProps.onFocus}
          error={restProps.error}
          disabled={restProps.disabled}
          readOnly={restProps.readOnly}
          required={restProps.required ?? config?.validation?.required ?? false}
          className={restProps.className}
          allowClear={(config as any)?.allowClear}
        />
      );
    
    case 'image-text':
      return <ImageText config={configForChild} value={restProps.value} {...commonProps} />;
    
    case 'image-viewer':
      return (
        <ImageViewer
          config={configForChild}
          value={restProps.value}
          sourceUrl={config?.sourceUrl || restProps.value?.url || restProps.value?.sourceUrl}
          content={config?.content || restProps.value?.b64_json || restProps.value?.content}
          alt={config?.alt || config?.imageAlt}
          width={config?.width || 512}
          height={config?.height || 512}
          className={restProps.className}
          objectFit={config?.objectFit || 'contain'}
          priority={config?.priority || false}
          quality={config?.quality || 90}
        />
      );

    case 'gallery-viewer':
      return (
        <GalleryViewer
          config={configForChild}
          value={restProps.value}
          images={config?.images}
          sourceUrls={config?.sourceUrls}
          defaultMode={config?.defaultMode ?? config?.galleryMode}
          showModeSwitcher={config?.showModeSwitcher}
          className={restProps.className}
        />
      );
    
    case 'video-viewer':
      return (
        <VideoViewer
          config={configForChild}
          value={restProps.value}
          sourceUrl={config?.sourceUrl || restProps.value?.url || restProps.value?.sourceUrl || restProps.value?.file_path}
          content={config?.content || restProps.value?.content}
          videoId={config?.videoId || restProps.value?.video_id || restProps.value?.videoId || restProps.value?.id}
          alt={config?.alt || config?.videoAlt}
          width={config?.width || '100%'}
          height={config?.height || 'auto'}
          className={restProps.className}
          autoplay={config?.autoplay || false}
          controls={config?.controls !== undefined ? config.controls : true}
          loop={config?.loop || false}
          muted={config?.muted || false}
          poster={config?.poster || restProps.value?.poster}
          playsInline={config?.playsInline !== undefined ? config.playsInline : true}
        />
      );
    
    case 'button':
      return (
        <Button
          variant={(config as any).variant || 'default'}
          size={(config as any).size || 'md'}
          disabled={restProps.disabled}
          onClick={(config as any).onClick || restProps.onChange}
          className={restProps.className}
        >
          {resolveDisplayLabel(
            (config as any).label ?? restProps.value ?? 'Button',
            language,
            defaultLang
          )}
        </Button>
      );
    
    case 'input':
      return (
        <Input
          variant={(config as any).variant || 'default'}
          size={(config as any).size || 'md'}
          value={restProps.value || ''}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => restProps.onChange?.(e.target.value)}
          disabled={restProps.disabled}
          placeholder={(configForChild as any)?.placeholder}
          className={restProps.className}
          {...(restProps.onBlur ? { onBlur: restProps.onBlur } as any : {})}
          {...(restProps.onFocus ? { onFocus: restProps.onFocus } as any : {})}
        />
      );
    
    case 'avatar':
      return (
        <Avatar
          src={restProps.value?.src || restProps.value || (config as any).src}
          alt={(config as any).alt}
          fallback={(config as any).fallback || restProps.value?.fallback || '?'}
          size={(config as any).size || 'md'}
          variant={(config as any).variant || 'default'}
          className={restProps.className}
        />
      );
    
    case 'color':
    case 'color-picker':
      return (
        <ColorPicker
          config={configForChild}
          value={restProps.value || (config as any).defaultValue}
          onChange={(value: string) => restProps.onChange?.(value)}
          onBlur={restProps.onBlur}
          onFocus={restProps.onFocus}
          error={restProps.error}
          disabled={restProps.disabled}
          required={restProps.required}
          id={(config as any).name || (config as any).id}
          className={restProps.className}
        />
      );

    case 'shape':
    case 'shape-picker':
      return (
        <ShapePicker
          config={configForChild}
          value={restProps.value || (config as any).defaultValue}
          onChange={(value: string) => restProps.onChange?.(value)}
          onBlur={restProps.onBlur}
          onFocus={restProps.onFocus}
          error={restProps.error}
          disabled={restProps.disabled}
          required={restProps.required}
          id={(config as any).name || (config as any).id}
          className={restProps.className}
        />
      );
    
    case 'rating':
      return (
        <Rating
          value={Number(restProps.value) || 0}
          maxValue={(config as any).maxValue || 5}
          size={(config as any).size || 'md'}
          showValue={true}
          onChange={restProps.onChange ? (value: number) => restProps.onChange?.(value) : undefined}
          disabled={restProps.disabled}
          label={configForChild?.label}
          required={restProps.required}
          error={restProps.error}
          className={restProps.className}
        />
      );
    
    case 'badge':
      return (
        <Badge
          variant={(config as any).variant || 'default'}
          size={(config as any).size || 'md'}
          className={restProps.className}
        >
          {resolveDisplayLabel(
            restProps.value ?? (config as any).label ?? 'Badge',
            language,
            defaultLang
          )}
        </Badge>
      );
    
    case 'countdown':
      return (
        <Countdown
          expireDate={restProps.value?.expireDate || restProps.value || (config as any).expireDate}
          startDate={restProps.value?.startDate || (config as any).startDate}
          includeTime={(config as any).includeTime !== false}
          showIcon={(config as any).showIcon !== false}
          size={(config as any).size || 'md'}
          className={restProps.className}
          fieldLabel={configForChild?.label ?? ''}
        />
      );

    case 'signature-pad':
    case 'signature': {
      const signatureConfig = {
        ...configForChild,
        ...validationConfig,
        readonly: Boolean(
          restProps.readOnly ||
            (configForChild as { readonly?: boolean })?.readonly ||
            (validationConfig as { readonly?: boolean })?.readonly,
        ),
        behavior: {
          ...((configForChild as { behavior?: { readOnly?: boolean } })?.behavior ?? {}),
          readOnly: Boolean(
            restProps.readOnly ||
              (configForChild as { behavior?: { readOnly?: boolean } })?.behavior?.readOnly,
          ),
        },
      };
      return (
        <SignaturePad
          config={signatureConfig}
          value={restProps.value ?? null}
          onChange={(v) => restProps.onChange?.(v ?? null)}
          onBlur={restProps.onBlur}
          onFocus={restProps.onFocus}
          error={restProps.error}
          disabled={restProps.disabled}
          required={restProps.required ?? config?.validation?.required ?? false}
          className={restProps.className}
          enableLock={(signatureConfig as any).enableLock}
          enableExportPng={(signatureConfig as any).enableExportPng ?? false}
          enableChangeColor={(signatureConfig as any).enableChangeColor}
          enableEraser={(signatureConfig as any).enableEraser}
          enableRawData={(signatureConfig as any).enableRawData}
          exportWithBackground={(signatureConfig as any).exportWithBackground}
          enableUserBaseLog={(signatureConfig as any).enableUserBaseLog}
        />
      );
    }

    case 'swipe-button': {
      const swipeConfig = {
        ...configForChild,
        ...validationConfig,
      };
      const currentValue = Boolean(restProps.value);
      return (
        <SwipeButton
          config={swipeConfig}
          value={currentValue}
          onChange={(next) => restProps.onChange?.(next)}
          onBlur={restProps.onBlur}
          onFocus={restProps.onFocus}
          disabled={restProps.disabled}
          required={restProps.required ?? config?.validation?.required ?? false}
          className={restProps.className}
        />
      );
    }

    case 'coupon':
    case 'coupon-reveal': {
      const couponConfig = {
        ...configForChild,
        ...validationConfig,
      };
      const couponValue =
        typeof restProps.value === 'string'
          ? restProps.value
          : restProps.value == null
            ? null
            : String(restProps.value);
      return (
        <CouponReveal
          config={couponConfig}
          value={couponValue}
          onChange={(next) => restProps.onChange?.(next)}
          onBlur={restProps.onBlur}
          onFocus={restProps.onFocus}
          disabled={restProps.disabled}
          required={restProps.required ?? config?.validation?.required ?? false}
          className={restProps.className}
          language={language}
          defaultLanguage={defaultLang}
        />
      );
    }
    
    case 'checklist': {
      const checklistItems = normalizeChecklistValue(restProps.value);
      const listInputValue = checklistToListInputItems(checklistItems);
      return (
        <ListInput
          value={listInputValue}
          onChange={(items) => restProps.onChange?.(listInputItemsToChecklist(items))}
          placeholder={(configForChild as any)?.placeholder || addItemFallback}
          addButtonText={(config as any).addButtonText || addItemFallback}
          label={configForChild?.label ?? ''}
          disabled={restProps.disabled}
          readOnly={Boolean(restProps.readOnly)}
          error={restProps.error}
          required={restProps.required}
          className={restProps.className}
          config={configForChild}
          showCheckbox={true}
          allowReorder={true}
          commitOnBlur={true}
          name={(config as any).name}
          transformForSubmit={(items) => listInputItemsToChecklistForSubmit(items)}
        />
      );
    }

    case 'list':
    case 'list-input':
      return (
        <ListInput
          value={restProps.value || []}
          onChange={(items) => restProps.onChange?.(listInputItemsToLabels(items))}
          placeholder={(configForChild as any)?.placeholder || getT(TRANSLATION_KEYS.PLACEHOLDER_ENTER_ANNOTATION, language, defaultLang)}
          addButtonText={
            (config as any).addButtonText ||
            getT(TRANSLATION_KEYS.BUTTON_ADD, language, defaultLang)
          }
          className={restProps.className}
          label={configForChild?.label ?? ''}
          required={restProps.required}
          error={restProps.error}
          disabled={restProps.disabled}
          readOnly={Boolean(restProps.readOnly)}
          config={configForChild}
        />
      );

    case 'key-value':
    case 'key-value-input':
    case 'keyValue':
    case 'keyvalueinput': {
      if (isEqmsSupportingEvidenceField(config)) {
        const resolvedFormData = (formData ?? storeFormData) as
          | Record<string, unknown>
          | undefined;
        return (
          <EqmsAssessmentFormFieldProxies
            field={config as Record<string, unknown>}
            value={restProps.value}
            onChange={restProps.onChange}
            formData={resolvedFormData}
            schema={formSchema}
            readOnly={Boolean(restProps.readOnly || restProps.disabled)}
            className={restProps.className}
          />
        );
      }

      const keyValueIsReadOnly = Boolean(restProps.readOnly || restProps.disabled);
      // Lock schema/dashboard/whiteboard Security mappings to the shared checklist group
      // (same as Schema SecurityTab + Dashboard specification dialog).
      const isSchemaAccessMappingsField = config?.name === 'schemaAccessMappings';
      const accessMappingsReferenceEntityId = isSchemaAccessMappingsField
        ? SCHEMA_ACCESS_ROLE_MAPPING_CHECKLIST_GROUP_ID
        : ((validationConfig as any).referenceEntityId ?? (config as any).referenceEntityId);
      const accessMappingsTargetSchema = isSchemaAccessMappingsField
        ? SCHEMA_ACCESS_ROLE_MAPPING_TARGET_SCHEMA
        : ((validationConfig as any).targetSchema ?? (config as any).targetSchema);
      const accessMappingsDefaultViewMode = isSchemaAccessMappingsField
        ? 'data-entry'
        : ((validationConfig as any).defaultViewMode ?? (config as any).defaultViewMode ?? 'free-mode');
      const accessMappingsIsRepeating = isSchemaAccessMappingsField
        ? true
        : ((validationConfig as any).isRepeating ?? (config as any).isRepeating ?? false);
      const accessMappingsAllowReorder = isSchemaAccessMappingsField
        ? true
        : ((validationConfig as any).allowReorder ??
            (validationConfig as any).enableReordering ??
            (config as any).allowReorder ??
            (config as any).enableReordering);
      const accessMappingsEnableChangeMode = isSchemaAccessMappingsField
        ? false
        : ((validationConfig as any).enableChangeMode ?? (config as any).enableChangeMode ?? false);

      return (
        <KeyValueInput
          config={{
            ...configForChild,
            label: resolvedLabel ?? config.label,
            placeholder: resolvedPlaceholder,
            caption: resolvedPlaceholder,
            referenceEntityId: accessMappingsReferenceEntityId,
            targetSchema: accessMappingsTargetSchema,
            validation: {
              ...(((configForChild as any).validation as Record<string, unknown> | undefined) ?? {}),
              ...(isSchemaAccessMappingsField
                ? {
                    isRepeating: true,
                    defaultViewMode: 'data-entry',
                    allowReorder: true,
                    enableChangeMode: false,
                    referenceEntityId: SCHEMA_ACCESS_ROLE_MAPPING_CHECKLIST_GROUP_ID,
                    targetSchema: SCHEMA_ACCESS_ROLE_MAPPING_TARGET_SCHEMA,
                  }
                : {}),
            },
          }}
          value={restProps.value || []}
          onChange={(items) => restProps.onChange?.(items)}
          title={(config as any).title}
          description={(config as any).description}
          keyPlaceholder={(config as any).keyPlaceholder}
          valuePlaceholder={(config as any).valuePlaceholder}
          addButtonText={(config as any).addButtonText}
          emptyStateText={(config as any).emptyStateText}
          showActiveToggle={(config as any).showActiveToggle ?? true}
          showColumnHeader={(config as any).showColumnHeader ?? true}
          defaultViewMode={keyValueIsReadOnly ? 'view' : accessMappingsDefaultViewMode}
          viewMode={keyValueIsReadOnly ? 'view' : (config as any).viewMode}
          enableChangeMode={keyValueIsReadOnly ? false : accessMappingsEnableChangeMode}
          referenceEntityId={accessMappingsReferenceEntityId}
          targetSchema={accessMappingsTargetSchema}
          persistChecklistAsInstance={
            (validationConfig as any).persistChecklistAsInstance ?? (config as any).persistChecklistAsInstance
          }
          checklistGroupField={
            (validationConfig as any).checklistGroupField ?? (config as any).checklistGroupField
          }
          definitionField={
            (validationConfig as any).definitionField ?? (config as any).definitionField
          }
          isRepeating={accessMappingsIsRepeating}
          allowReorder={accessMappingsAllowReorder}
          className={restProps.className}
          error={restProps.error}
          disabled={restProps.disabled}
          readOnly={Boolean(restProps.readOnly)}
          required={restProps.required}
        />
      );
    }

    case 'sortable-selector': {
      const options = normalizeOptionArray((config as any)?.options ?? []);
      const optionItems: SortableSelectorItem[] = options.map((opt) => ({
        id: String(opt.id ?? opt.label ?? ''),
        label: resolveDisplayLabel(opt.label ?? opt.id, language, defaultLang) || String(opt.id ?? ''),
        ...(opt.icon && { icon: <IconRenderer iconName={opt.icon} className="h-3 w-3" /> }),
        ...(opt.color && { color: opt.color }),
      })).filter((item) => item.id !== '');
      const rawValue = restProps.value;
      const selectedIds = Array.isArray(rawValue)
        ? rawValue.map((v) => (typeof v === 'object' && v !== null && 'id' in v ? String((v as any).id) : String(v)))
        : [];
      const selectedItems: SortableSelectorItem[] = selectedIds
        .map((id) => optionItems.find((o) => o.id === id) ?? { id, label: id })
        .filter((item) => item.id !== '');
      const availableItems = optionItems.filter((o) => !selectedIds.includes(o.id));
      return (
        <SortableSelector
          config={configForChild}
          availableItems={availableItems}
          selectedItems={selectedItems}
          onChange={(items) => restProps.onChange?.(items)}
          fieldLabel={configForChild?.label ?? ''}
          className={restProps.className}
          sourceUrl={(config as any)?.sourceUrl}
          queryParams={(config as any)?.queryParams}
          transform={(config as any)?.transform}
        />
      );
    }
    
    case 'tag-input':
    case 'tag':
      return (
        <TagInput
          config={configForChild}
          {...commonProps}
          validateEmail={(config as any)?.validateEmail ?? false}
          maxTags={(config as any)?.maxTags}
        />
      );
    
    case 'language-selector':
    case 'language':
      return (
        <LanguageSelector
          config={configForChild}
          value={restProps.value}
          onChange={restProps.onChange}
          onBlur={restProps.onBlur}
          onFocus={restProps.onFocus}
          error={restProps.error}
          disabled={restProps.disabled}
          required={restProps.required}
          className={restProps.className}
          placeholder={(configForChild as any)?.placeholder}
          defaultLanguage={(config as any)?.defaultLanguage}
          size={(config as any)?.size || 'md'}
          /** Form field = output/data language; do not switch global app language unless schema opts in. */
          syncToStore={(configForChild as any)?.syncToStore === true}
          plainTrigger={
            (configForChild as any)?.plainTrigger === true ||
            (config as any)?.plainTrigger === true ||
            (configForChild as any)?.metadata?.plainTrigger === true
          }
        />
      );
    
    case 'formula':
      return (
        <FormulaField
          config={configForChild}
          value={restProps.value}
          onChange={restProps.onChange}
          onBlur={restProps.onBlur}
          onFocus={restProps.onFocus}
          error={restProps.error}
          disabled={restProps.disabled}
          required={restProps.required}
          className={restProps.className}
          formData={(formData ?? storeFormData) as Record<string, unknown> | undefined}
        />
      );

    case 'risk-action-priority':
      return (
        <RiskActionPriorityField
          config={configForChild}
          value={restProps.value}
          onChange={restProps.onChange}
          onBlur={restProps.onBlur}
          onFocus={restProps.onFocus}
          error={restProps.error}
          disabled={restProps.disabled}
          required={restProps.required}
          className={restProps.className}
          formData={(formData ?? storeFormData) as Record<string, unknown> | undefined}
        />
      );

    case 'letter-template':
      return (
        <LetterTemplateField
          config={configForChild}
          value={restProps.value}
          onChange={restProps.onChange}
          onBlur={restProps.onBlur}
          onFocus={restProps.onFocus}
          error={restProps.error}
          disabled={restProps.disabled}
          required={restProps.required}
          className={restProps.className}
          readOnly={Boolean(restProps.readOnly || restProps.disabled)}
          formData={(formData ?? storeFormData) as Record<string, unknown> | undefined}
        />
      );

    case 'parametric-matrix':
    case 'parametricmatrix':
      return (
        <ParametricMatrix
          config={configForChild}
          value={restProps.value}
          onChange={restProps.onChange}
          label={resolvedLabel ?? config.label}
          disabled={restProps.disabled}
          readOnly={Boolean(restProps.readOnly || restProps.disabled)}
          error={restProps.error}
          className={restProps.className}
        />
      );

    case 'allocation-slider':
    case 'allocationSlider':
    case 'allocationslider': {
      const allocationField = {
        ...(config as Record<string, unknown>),
        ...mergedComponentOptions,
      };
      return (
        <AllocationSlider
          config={{
            ...configForChild,
            ...allocationField,
            label: resolvedLabel ?? config.label,
          }}
          value={restProps.value}
          onChange={restProps.onChange}
          onBlur={restProps.onBlur}
          onFocus={restProps.onFocus}
          label={resolvedLabel ?? config.label}
          disabled={restProps.disabled}
          readOnly={Boolean(restProps.readOnly || restProps.disabled)}
          required={restProps.required ?? config?.validation?.required ?? false}
          error={restProps.error}
          className={restProps.className}
        />
      );
    }

    case 'inline-chart':
    case 'inlinechart':
      return (
        <InlineChartField
          config={configForChild}
          formData={(formData ?? storeFormData) as Record<string, unknown> | undefined}
          label={resolvedLabel ?? config.label}
          className={restProps.className}
        />
      );
    
      default:
        loggingCustom(LogType.CLIENT_LOG, 'warn', `Unknown form element type: ${elementType} ${JSON.stringify(config)}`);
        return <UnknownControl config={configForChild} componentType={elementType} {...commonProps} />;
    }
  };

  return (
    <div className="w-full nx-form-element">
      {!isKeyValueElement &&
        !isAllocationSliderElement &&
        !childOwnsLabel &&
        (labelBlock || compactInputLabelBlock)}
      <div>
        {renderElement()}
      </div>
      {!isKeyValueElement && !isAllocationSliderElement && placeholderCaptionBlock}
      {!isKeyValueElement &&
        !isAllocationSliderElement &&
        elementType !== 'formula' &&
        elementType !== 'risk-action-priority' &&
        thresholdCaptionBlock}
      {moreInfoConfig && moreInfoUrl ? (
        <FieldMoreInfoModal
          isOpen={isMoreInfoOpen}
          onClose={() => setIsMoreInfoOpen(false)}
          moreInfo={moreInfoConfig}
          fieldValue={restProps.value}
          fieldLabel={resolvedLabel}
        />
      ) : null}
    </div>
  );
};

FormElementFactory.displayName = 'FormElementFactory';
