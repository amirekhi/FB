// Form Elements Export

export * from './types';
export * from './components/TextInput';
export * from './components/SearchInput';
export { AppSearchCommand, openAppSearchCommand } from './components/AppSearchCommand';
export type { AppSearchCommandProps } from './components/AppSearchCommand';
export * from './hooks/use-usage-statistics';
export * from './components/Textarea';
export * from './components/JsonInput';
// MarkdownInput / GraphInput intentionally omitted from this barrel — they pull
// milkdown/cytoscape graphs. Use FormElementFactory dynamic() or deep imports.
export * from './components/Checkbox';
export * from './components/CheckboxList';
export * from './components/BadgeSelector';
export * from './components/MultiSelect';
export * from './components/RadioGroup';
export { FormElementFactory } from './components/FormElementFactory';

export * from './components/Button';
export * from './components/CopyContent';
export * from './components/Input';
export * from './components/Select';
export * from './components/Avatar';
export * from './components/IconBox';
// PopupPicker is heavy — barrel exports the lazy wrapper; deep-import ./PopupPicker for eager use.
export { PopupPicker } from './components/PopupPicker.lazy';
export type { PopupPickerProps } from './components/PopupPicker';
export * from './components/ColorPicker';
export * from './components/ShapePicker';
export * from './components/Rating';
export * from './components/Badge';
export * from './components/CodeBadge';
export * from './components/Countdown';
export * from './components/AddButtonFull';
export * from './components/ImageText';
export * from './components/ConfirmationMessage';
export * from './components/EmailInput';
export * from './components/URLInput';
export * from './components/PhoneInput';
export * from './components/PasswordInput';
export * from './components/ApiKeyInput';
export * from './components/NumberInput';
export * from './components/DateInput';
export * from './components/DatePickerCalendar';
export * from './components/DateRangePresetField';
export * from './components/DateTimeInput';
export * from './components/FileInput';
export * from './components/PickerInput';
export * from './components/IconInput';
export * from './components/FieldMoreInfoModal';
export * from './components/ScheduleInput';
export * from './components/Switch';
export * from './components/Toggle';
export * from './components/MinusPositiveToggle';
export * from './components/ToggleGroup';
export * from './components/Slider';
export { AllocationSlider } from './components/AllocationSlider';
export type { AllocationSliderProps } from './components/AllocationSlider';
export type {
  AllocationSliderItem,
  AllocationSliderValue,
  AllocationOptionSeed,
} from './utils/allocation-slider.utils';
export {
  buildAllocationSliderValue,
  parseAllocationSliderValue,
} from './utils/allocation-slider.utils';
export { SignaturePad } from './components/SignaturePad.lazy';
export type {
  SignaturePadProps,
  SignaturePadConfig,
  SignaturePadValue,
} from './components/SignaturePad';
export * from './components/SwipeButton';
export * from './components/CouponReveal';
export * from './components/OTPInput';
export * from './components/NameInput';
export { Label } from './components/Label';
export * from './components/CTAButton';
export * from './components/ButtonMinimal';
export * from './components/SyncButton';
export * from './go-to-top-form';
export * from './components/Tabs';
export * from './components/SortableSelector';
export * from './components/ListInput';
export * from './components/KeyValueInput';
export * from './components/KeyValueInputDialog';
export * from './components/KeyValueInputButton';
export * from './components/KeyValueAiButton';
export * from './components/KeyValueAiDialog';
export * from './utils/key-value-field-config';
export * from './utils/key-value-ai-yaml.util';
export * from './utils/key-value-aggregation.utils';
export * from './utils/checklist-value-utils';
export * from './components/TagInput';
export * from './components/LanguageSelector';
export * from './components/ForceIcon';
export { ImageViewer } from './components/ImageViewer.lazy';
export type { ImageViewerProps } from './components/ImageViewer';
export { GalleryViewer } from './components/GalleryViewer.lazy';
export type { GalleryViewerProps, GalleryViewMode } from './components/GalleryViewer';
export { VideoViewer } from './components/VideoViewer.lazy';
export type { VideoViewerProps } from './components/VideoViewer';
export * from './components/AiBuilderResponseViewer';
export * from './components/AiBuilderResponsePreviewTrigger';
export * from './components/AiResponseSummary';
export * from './components/NumberInputAnimated';
export * from './components/AnimatedCountingNumber';
export { BarcodeScannerInput } from './components/BarcodeScannerInput.lazy';
export type { BarcodeScannerInputProps } from './components/BarcodeScannerInput';
// GraphInput omitted from barrel — deep-import or FormElementFactory dynamic().
export * from './hooks/useOptionsFromUrl';
export * from './hooks/useOptionsFromSchemaOrUrl';
export * from './hooks/useReferenceBasedOptionSource';
export * from './content-type-editor';
