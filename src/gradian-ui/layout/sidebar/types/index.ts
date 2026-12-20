// Sidebar Types

import type React from 'react';
import { BaseComponentProps } from '../../../shared/types';
import { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { LucideIcon } from 'lucide-react';

export interface SidebarProps extends BaseComponentProps {
  /**
   * Whether the sidebar is collapsed
   */
  isCollapsed: boolean;
  
  /**
   * Callback when sidebar toggle is clicked
   */
  onToggle: () => void;
  
  /**
   * Whether this is a mobile sidebar
   */
  isMobile?: boolean;
  
  /**
   * Sidebar configuration
   */
  config?: SidebarConfig;

  /**
   * Right-to-left layout (sidebar on right, content on left)
   */
  isRtl?: boolean;

  /**
   * Called when a navigation link is clicked (e.g. to close mobile sidebar after route change).
   */
  onNavigate?: () => void;

  /**
   * Status badges shown above the company selector on responsive breakpoints (below lg).
   */
  statusBadges?: React.ReactNode;
}

export interface SidebarConfig {
  /**
   * Brand/Logo configuration
   */
  brand?: {
    logo?: string;
    title: string;
    subtitle?: string;
    href?: string;
  };
  
  /**
   * Styling configuration
   */
  styling?: {
    variant?: 'default' | 'minimal' | 'compact';
    backgroundColor?: string;
    textColor?: string;
    collapsedWidth?: number;
    expandedWidth?: number;
  };
  
  /**
   * Behavior configuration
   */
  behavior?: {
    collapsible?: boolean;
    collapseOnMobile?: boolean;
    sticky?: boolean;
  };
}

export interface NavigationItem {
  /**
   * Unique identifier
   */
  id?: string;
  
  /**
   * Display name
   */
  name: string;
  
  /**
   * Navigation href
   */
  href: string;
  
  /**
   * Icon component
   */
  icon: LucideIcon;
  
  /**
   * Description of the menu item (for search purposes)
   */
  description?: string;
  
  /**
   * Whether the item is active
   */
  isActive?: boolean;
  
  /**
   * Badge/count to display
   */
  badge?: number | string;

  /**
   * When true, this link targets a System Administrator–only route
   * (show a minimal crown badge next to the label, like draft schemas).
   */
  requiresSystemAdmin?: boolean;
  
  /**
   * Sub-items (for nested navigation)
   */
  children?: NavigationItem[];
}

export interface SidebarHeaderProps extends BaseComponentProps {
  brand?: SidebarConfig['brand'];
  isCollapsed: boolean;
  isMobile: boolean;
  onToggle: () => void;
  isRtl?: boolean;
}

export interface SidebarNavigationProps extends BaseComponentProps {
  items: NavigationItem[];
  isCollapsed: boolean;
  isMobile: boolean;
  activePath?: string;
  onItemClick?: (item: NavigationItem) => void;
  /** Called when any nav link is clicked (e.g. close mobile sidebar). */
  onNavigate?: () => void;
  searchQuery?: string;
}

