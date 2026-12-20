'use client';

import React from 'react';
import { Select, SelectOption } from './Select';
import { cn } from '../../../shared/utils';

export interface ShapePickerProps {
  config?: {
    name?: string;
    label?: string;
    placeholder?: string;
    required?: boolean;
    defaultValue?: string;
    options?: SelectOption[];
    validation?: {
      required?: boolean;
    };
  };
  value?: string;
  onChange?: ((value: string) => void) | ((e: React.ChangeEvent<HTMLInputElement>) => void);
  onBlur?: () => void;
  onFocus?: () => void;
  error?: string;
  id?: string;
  className?: string;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
}

const SHAPE_STROKE = '#334155';
const SHAPE_FILL = '#e2e8f0';

const SHAPE_POINTS: Record<string, string> = {
  triangle: '12,4 20,20 4,20',
  'round-triangle': '12,4 20,20 4,20',
  rhomboid: '7,4 20,4 17,20 4,20',
  'right-rhomboid': '5,4 18,4 20,20 7,20',
  diamond: '12,3 21,12 12,21 3,12',
  'round-diamond': '12,3 21,12 12,21 3,12',
  pentagon: '12,3 20,9 17,20 7,20 4,9',
  'round-pentagon': '12,3 20,9 17,20 7,20 4,9',
  hexagon: '7,4 17,4 21,12 17,20 7,20 3,12',
  'round-hexagon': '7,4 17,4 21,12 17,20 7,20 3,12',
  'concave-hexagon': '7,4 17,4 15,12 17,20 7,20 9,12',
  heptagon: '12,3 19,6 21,12 18,19 12,21 6,19 3,12',
  'round-heptagon': '12,3 19,6 21,12 18,19 12,21 6,19 3,12',
  octagon: '8,3 16,3 21,8 21,16 16,21 8,21 3,16 3,8',
  'round-octagon': '8,3 16,3 21,8 21,16 16,21 8,21 3,16 3,8',
  star: '12,3 14.8,9 21,9.2 16,13.4 17.8,20 12,16.5 6.2,20 8,13.4 3,9.2 9.2,9',
  vee: '4,4 12,20 20,4 16,4 12,12 8,4',
  polygon: '6,4 18,4 21,11 15,20 8,19 3,12',
};

const ShapePreview: React.FC<{ shapeId: string }> = ({ shapeId }) => {
  const commonProps = {
    stroke: SHAPE_STROKE,
    strokeWidth: 1.3,
    fill: SHAPE_FILL,
  };

  const renderShape = () => {
    if (shapeId === 'ellipse') return <ellipse cx="12" cy="12" rx="8.5" ry="6.8" {...commonProps} />;
    if (shapeId === 'rectangle') return <rect x="4" y="6" width="16" height="12" rx="0" {...commonProps} />;
    if (shapeId === 'round-rectangle')
      return <rect x="4" y="6" width="16" height="12" rx="3.5" {...commonProps} />;
    if (shapeId === 'bottom-round-rectangle')
      return <path d="M4 6H20V15.5Q20 18 17.5 18H6.5Q4 18 4 15.5V6Z" {...commonProps} />;
    if (shapeId === 'cut-rectangle')
      return <polygon points="6,6 18,6 20,8 20,16 18,18 6,18 4,16 4,8" {...commonProps} />;
    if (shapeId === 'barrel')
      return <path d="M6 6Q12 3.5 18 6V18Q12 20.5 6 18V6Z" {...commonProps} />;
    if (shapeId === 'tag')
      return <path d="M4 8.5L9 4H20V20H9L4 15.5V8.5Z" {...commonProps} />;
    if (shapeId === 'round-tag')
      return <path d="M4 9.5L9.5 4H19Q20 4 20 5V19Q20 20 19 20H9.5L4 14.5V9.5Z" {...commonProps} />;

    const points = SHAPE_POINTS[shapeId];
    if (!points) {
      return <rect x="4" y="6" width="16" height="12" rx="3.5" {...commonProps} />;
    }
    return (
      <polygon
        points={points}
        {...commonProps}
        strokeLinejoin={shapeId.includes('round') ? 'round' : 'miter'}
      />
    );
  };

  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      {renderShape()}
    </svg>
  );
};

const SHAPE_OPTIONS: SelectOption[] = [
  { id: 'ellipse', label: 'Ellipse', preview: <ShapePreview shapeId="ellipse" /> },
  { id: 'triangle', label: 'Triangle', preview: <ShapePreview shapeId="triangle" /> },
  { id: 'round-triangle', label: 'Round Triangle', preview: <ShapePreview shapeId="round-triangle" /> },
  { id: 'rectangle', label: 'Rectangle', preview: <ShapePreview shapeId="rectangle" /> },
  { id: 'round-rectangle', label: 'Round Rectangle', preview: <ShapePreview shapeId="round-rectangle" /> },
  {
    id: 'bottom-round-rectangle',
    label: 'Bottom Round Rectangle',
    preview: <ShapePreview shapeId="bottom-round-rectangle" />,
  },
  { id: 'cut-rectangle', label: 'Cut Rectangle', preview: <ShapePreview shapeId="cut-rectangle" /> },
  { id: 'barrel', label: 'Barrel', preview: <ShapePreview shapeId="barrel" /> },
  { id: 'rhomboid', label: 'Rhomboid', preview: <ShapePreview shapeId="rhomboid" /> },
  { id: 'right-rhomboid', label: 'Right Rhomboid', preview: <ShapePreview shapeId="right-rhomboid" /> },
  { id: 'diamond', label: 'Diamond', preview: <ShapePreview shapeId="diamond" /> },
  { id: 'round-diamond', label: 'Round Diamond', preview: <ShapePreview shapeId="round-diamond" /> },
  { id: 'pentagon', label: 'Pentagon', preview: <ShapePreview shapeId="pentagon" /> },
  { id: 'round-pentagon', label: 'Round Pentagon', preview: <ShapePreview shapeId="round-pentagon" /> },
  { id: 'hexagon', label: 'Hexagon', preview: <ShapePreview shapeId="hexagon" /> },
  { id: 'round-hexagon', label: 'Round Hexagon', preview: <ShapePreview shapeId="round-hexagon" /> },
  { id: 'concave-hexagon', label: 'Concave Hexagon', preview: <ShapePreview shapeId="concave-hexagon" /> },
  { id: 'heptagon', label: 'Heptagon', preview: <ShapePreview shapeId="heptagon" /> },
  { id: 'round-heptagon', label: 'Round Heptagon', preview: <ShapePreview shapeId="round-heptagon" /> },
  { id: 'octagon', label: 'Octagon', preview: <ShapePreview shapeId="octagon" /> },
  { id: 'round-octagon', label: 'Round Octagon', preview: <ShapePreview shapeId="round-octagon" /> },
  { id: 'star', label: 'Star', preview: <ShapePreview shapeId="star" /> },
  { id: 'tag', label: 'Tag', preview: <ShapePreview shapeId="tag" /> },
  { id: 'round-tag', label: 'Round Tag', preview: <ShapePreview shapeId="round-tag" /> },
  { id: 'vee', label: 'Vee', preview: <ShapePreview shapeId="vee" /> },
  { id: 'polygon', label: 'Polygon', preview: <ShapePreview shapeId="polygon" /> },
];

export const ShapePicker: React.FC<ShapePickerProps> = ({
  config,
  value,
  onChange,
  onBlur,
  onFocus,
  error,
  id,
  className,
  disabled = false,
  required = false,
  placeholder,
}) => {
  const fieldName = config?.name || id || 'shape-picker';
  const fieldLabel = config?.label;
  const fieldPlaceholder = placeholder || config?.placeholder || 'Select shape';
  const isRequired = required || config?.validation?.required || false;

  const shapeOptions =
    config?.options && config.options.length > 0
      ? config.options.map((opt: any) => ({
          id: String(opt.id || opt.value || opt),
          label: opt.label || String(opt.id || opt.value || opt),
          icon: opt.icon,
          color: opt.color,
        }))
      : SHAPE_OPTIONS;

  const resolvedValue = value ?? config?.defaultValue ?? undefined;

  const handleValueChange = (selectedValue: string) => {
    if (!onChange) return;
    (onChange as (value: string) => void)(selectedValue);
    onBlur?.();
  };

  return (
    <div className={cn('w-full', className)}>
      <Select
        config={{
          name: fieldName,
          label: fieldLabel,
          placeholder: fieldPlaceholder,
          required: isRequired,
          validation: config?.validation,
        }}
        options={shapeOptions}
        value={resolvedValue}
        onValueChange={handleValueChange}
        onBlur={onBlur}
        onFocus={onFocus}
        error={error}
        disabled={disabled}
        required={isRequired}
        sortAtoZ={false}
        className={className}
      />
    </div>
  );
};

ShapePicker.displayName = 'ShapePicker';

