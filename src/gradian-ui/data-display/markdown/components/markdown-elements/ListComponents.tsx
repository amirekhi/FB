'use client';

import React from 'react';
import { TaskListItem } from '../TaskListItem';
import { isTaskList, isEmptyChildren } from '../../utils/markdownComponentUtils';
import { cn } from '@/gradian-ui/shared/utils';
import { useMarkdownBlockDir } from '../MarkdownDirContext';

export interface ListItemProps {
  children?: React.ReactNode;
  checked?: boolean;
  [key: string]: any;
}

export interface UnorderedListProps {
  children?: React.ReactNode;
  [key: string]: any;
}

export interface OrderedListProps {
  children?: React.ReactNode;
  [key: string]: any;
}

function extractTextContent(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractTextContent).join('');
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractTextContent(node.props.children);
  }
  return '';
}

export function UnorderedList({ children, ...props }: UnorderedListProps) {
  const taskList = isTaskList(children);
  
  // Filter out empty list items
  const filteredChildren = React.Children.toArray(children).filter((child: any) => {
    if (React.isValidElement(child) && child.props) {
      const props = child.props as { children?: React.ReactNode };
      return !isEmptyChildren(props.children);
    }
    return true;
  });

  if (taskList) {
    return (
      <ul
        className="markdown-task-list list-none ms-0 mb-4 space-y-2 text-slate-700 dark:text-slate-300 min-w-0 max-w-full wrap-break-word overflow-wrap-anywhere"
        {...props}
      >
        {filteredChildren.length > 0 ? filteredChildren : null}
      </ul>
    );
  }

  return (
    <ul className="list-disc ms-6 mb-4 space-y-1 text-slate-700 dark:text-slate-300 min-w-0 max-w-full wrap-break-word overflow-wrap-anywhere" {...props}>
      {filteredChildren.length > 0 ? filteredChildren : null}
    </ul>
  );
}

export function OrderedList({ children, ...props }: OrderedListProps) {
  // Filter out empty list items
  const filteredChildren = React.Children.toArray(children).filter((child: any) => {
    if (React.isValidElement(child) && child.props) {
      const props = child.props as { children?: React.ReactNode };
      return !isEmptyChildren(props.children);
    }
    return true;
  });

  return (
    <ol className="list-decimal ms-6 mb-4 space-y-1 text-slate-700 dark:text-slate-300 min-w-0 max-w-full wrap-break-word overflow-wrap-anywhere" {...props}>
      {filteredChildren.length > 0 ? filteredChildren : null}
    </ol>
  );
}

export function ListItem({ children, checked, ...props }: ListItemProps) {
  const isTaskListItem = checked !== null && checked !== undefined;
  const { dir, className: dirClassName } = useMarkdownBlockDir(extractTextContent(children));

  // Don't render empty list items
  if (isEmptyChildren(children)) {
    return null;
  }

  if (isTaskListItem) {
    return (
      <TaskListItem checked={checked} {...props} dir={dir} className={dirClassName}>
        {children}
      </TaskListItem>
    );
  }

  return (
    <li
      {...props}
      dir={dir}
      className={cn(
        'mb-1 min-w-0 max-w-full wrap-break-word overflow-wrap-anywhere',
        dirClassName,
      )}
    >
      {children}
    </li>
  );
}
