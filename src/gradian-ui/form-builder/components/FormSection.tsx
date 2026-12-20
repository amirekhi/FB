// Form Section Component

import React from 'react';
import { FormSectionProps } from '@/gradian-ui/schema-manager/types/form-schema';
import { FormElementFactory } from '../form-elements/components/FormElementFactory';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { cn } from '../../shared/utils';
import {
  FORM_SECTION_CONTAINER_CLASS,
  getFormSectionGridClasses,
} from '../utils/form-section-layout';
import {
  FORM_NESTED_ITEM_CARD,
  FORM_SECTION_COUNT_CHIP,
  FORM_SECTION_DESCRIPTION,
  FORM_SECTION_EMPTY_WELL,
  FORM_SECTION_SHELL,
  FORM_SECTION_SHELL_CARD,
  FORM_SECTION_SHELL_MINIMAL,
  FORM_SECTION_TITLE,
} from '../utils/form-chrome-styles';
import { getFieldsForSection, isFormFieldHiddenInAdMode } from '../form-elements/utils/field-resolver';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { areFormSectionPropsEqual } from '../utils/form-section-memo.util';
import { HiddenFormulaFields } from './HiddenFormulaFields';
import { hasDefinedFieldDefaultValue } from '@/gradian-ui/form-builder/utils/resolve-field-default-value';

const FormSectionComponent: React.FC<FormSectionProps> = ({
  section,
  schema,
  values,
  errors,
  touched,
  onChange,
  onBlur,
  onFocus,
  disabled = false,
  repeatingItems,
  onAddRepeatingItem,
  onRemoveRepeatingItem,
  systemSectionFieldNames,
}) => {
  // Get fields for this section from the schema
  const fields = getFieldsForSection(schema, section.id);
  const { title, description, layout, styling, isRepeatingSection } = section;
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const noItemsAddedYet = getT(TRANSLATION_KEYS.EMPTY_NO_ITEMS_ADDED_YET, language, defaultLang);

  const sectionClasses = cn(
    'space-y-3',
    styling?.className
  );

  const gridClasses = getFormSectionGridClasses(layout?.columns, {
    gap: layout?.gap,
    direction: layout?.direction,
  });

  const renderFields = (fieldsToRender: typeof fields, itemIndex?: number) => {
    // Filter and sort fields by order to ensure correct tab order
    const visibleFields = fieldsToRender
      .filter(
        (field) =>
          field &&
          !field.hidden &&
          !(field as any).layout?.hidden &&
          !field.inactive &&
          !isFormFieldHiddenInAdMode(field) &&
          !systemSectionFieldNames?.has(field.name)
      )
      .sort((a, b) => {
        const orderA = a.order ?? 999;
        const orderB = b.order ?? 999;
        return orderA - orderB;
      });

    return visibleFields.map((field) => {

      const fieldName = itemIndex !== undefined ? `${field.name}[${itemIndex}]` : field.name;
      let fieldValue = itemIndex !== undefined 
        ? values[field.name]?.[itemIndex] 
        : values[field.name];
      
      // Use defaultValue if value is undefined, null, or empty string
      if ((fieldValue === undefined || fieldValue === null || fieldValue === '') && hasDefinedFieldDefaultValue(field.defaultValue)) {
        fieldValue = field.defaultValue;
      }
      
      const fieldError = itemIndex !== undefined 
        ? errors[`${field.name}[${itemIndex}]`] || errors[field.name]?.[itemIndex]
        : errors[field.name];
      let fieldTouched: boolean;
      if (itemIndex !== undefined) {
        const touchedValue = touched[field.name];
        if (Array.isArray(touchedValue)) {
          fieldTouched = touchedValue[itemIndex] || false;
        } else {
          fieldTouched = Boolean(touched[`${field.name}[${itemIndex}]`]);
        }
      } else {
        const touchedValue = touched[field.name];
        fieldTouched = typeof touchedValue === 'boolean' ? touchedValue : false;
      }

      return (
        <div
          key={field.id}
          data-form-field={fieldName}
          className={cn(
            'space-y-2',
            ((field as any).layout?.width === '50%') && '@md:col-span-1',
            ((field as any).layout?.width === '33.33%' || (field as any).layout?.width === '33.3%') && '@md:col-span-1',
            ((field as any).layout?.width === '100%') && 'col-span-full',
            (field.colSpan ?? (field as any).layout?.colSpan) && `col-span-${field.colSpan ?? (field as any).layout?.colSpan}`,
            (field as any).layout?.rowSpan && `row-span-${(field as any).layout.rowSpan}`
          )}
          style={{ order: field.order ?? (field as any).layout?.order }}
        >
          <FormElementFactory
            field={field}
            value={fieldValue}
            error={fieldError}
            touched={fieldTouched}
            onChange={(value) => onChange(fieldName, value)}
            onBlur={() => onBlur(fieldName)}
            onFocus={() => onFocus(fieldName)}
            disabled={disabled || field.disabled}
            formData={
              itemIndex !== undefined
                ? (values as Record<string, unknown>)
                : (values as Record<string, unknown>)
            }
          />
        </div>
      );
    });
  };

  if (isRepeatingSection && repeatingItems) {
    return (
      <div className={sectionClasses}>
        <HiddenFormulaFields
          fields={fields}
          values={values as Record<string, unknown>}
          onChange={onChange}
          disabled={disabled}
        />
        <div className="space-y-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className={FORM_SECTION_TITLE}>{title}</h3>
              <span className={FORM_SECTION_COUNT_CHIP}>
                {repeatingItems.length}
              </span>
            </div>
            {description && (
              <p className={FORM_SECTION_DESCRIPTION}>{description}</p>
            )}
          </div>

          {repeatingItems.length === 0 ? (
            <div className={cn(FORM_SECTION_EMPTY_WELL, 'py-8 text-center')}>
              <p className="text-sm">{noItemsAddedYet}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {repeatingItems.map((item, index) => (
                <Card key={item.id || `item-${index}`} className={FORM_NESTED_ITEM_CARD}>
                  <CardHeader className="px-6 pb-4 pt-6">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {section.repeatingConfig?.itemTitle 
                          ? section.repeatingConfig.itemTitle(index + 1)
                          : `${title} ${index + 1}`
                        }
                      </CardTitle>
                      {onRemoveRepeatingItem && (
                        <button
                          type="button"
                          onClick={() => onRemoveRepeatingItem(index)}
                          className="rounded-full p-2 text-slate-400 transition-colors duration-200 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/30"
                          disabled={disabled}
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="px-6 pb-6">
                    <div className={FORM_SECTION_CONTAINER_CLASS}>
                      <div className={gridClasses}>
                        {renderFields(fields, index)}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {onAddRepeatingItem && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={onAddRepeatingItem}
                disabled={disabled}
                className="flex w-full items-center justify-center rounded-2xl border border-dashed border-slate-300/80 px-4 py-3 text-slate-600 transition-colors duration-200 hover:border-violet-300/50 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:text-slate-400 dark:hover:border-violet-400/30 dark:hover:text-slate-200"
              >
                <svg className="w-5 h-5 me-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Add {title}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <Card className={cn(
      FORM_SECTION_SHELL,
      styling?.variant === 'minimal' && FORM_SECTION_SHELL_MINIMAL,
      styling?.variant === 'card' && FORM_SECTION_SHELL_CARD,
    )}>
      <CardHeader className="px-6 pb-4 pt-6">
        <CardTitle className={FORM_SECTION_TITLE}>{title}</CardTitle>
        {description && (
          <p className={FORM_SECTION_DESCRIPTION}>{description}</p>
        )}
      </CardHeader>
      <CardContent className="px-6 pb-6">
        <div className={sectionClasses}>
          <div className={FORM_SECTION_CONTAINER_CLASS}>
            <div className={gridClasses}>
              {renderFields(fields)}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export const FormSection = React.memo(FormSectionComponent, areFormSectionPropsEqual);

FormSection.displayName = 'FormSection';
