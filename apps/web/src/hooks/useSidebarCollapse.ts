"use client";

import { useEffect, useRef, useCallback } from "react";
import { useSelector, useDispatch } from "react-redux";
import type { RootState } from "@/store/store";
import {
  collapseSidebar as collapseAction,
  expandSidebar as expandAction,
  hydrateSidebar,
} from "@/store/sidebarSlice";

const STORAGE_KEY = "chat:sidebar-collapsed";
const SWIPE_THRESHOLD_PX = 20;

export interface UseSidebarCollapseReturn {
  isCollapsed: boolean;
  isInstant: boolean;
  sidebarRef: React.RefObject<HTMLDivElement | null>;
  expand: () => void;
  collapse: () => void;
  toggle: () => void;
}

export function useSidebarCollapse(): UseSidebarCollapseReturn {
  const dispatch = useDispatch();
  const { isCollapsed, isInstant } = useSelector(
    (state: RootState) => state.sidebar,
  );

  const sidebarRef = useRef<HTMLDivElement | null>(null);
  const startXRef = useRef<number | null>(null);
  const startYRef = useRef<number | null>(null);
  const isCollapsedRef = useRef(isCollapsed);

  useEffect(() => {
    isCollapsedRef.current = isCollapsed;
  }, [isCollapsed]);

  // Hydrate from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "true") {
        dispatch(hydrateSidebar(true));
      }
    } catch {
      // Ignore storage errors
    }
  }, [dispatch]);

  // Persist to localStorage whenever isCollapsed changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, String(isCollapsed));
    } catch {
      // Ignore storage errors
    }
  }, [isCollapsed]);

  const doCollapse = useCallback(() => {
    dispatch(collapseAction());
  }, [dispatch]);

  const doExpand = useCallback(() => {
    dispatch(expandAction());
  }, [dispatch]);

  const doToggle = useCallback(() => {
    if (isCollapsedRef.current) {
      doExpand();
    } else {
      doCollapse();
    }
  }, [doExpand, doCollapse]);

  // Attach global window listeners on drag for 100% reliable swipe detection
  useEffect(() => {
    const sidebarEl = sidebarRef.current;
    if (!sidebarEl) return;

    const handleDragStart = (clientX: number, clientY: number) => {
      startXRef.current = clientX;
      startYRef.current = clientY;
    };

    const handleDragMove = (clientX: number, clientY: number) => {
      if (startXRef.current === null || startYRef.current === null) return;
      const deltaX = clientX - startXRef.current;
      const deltaY = clientY - startYRef.current;

      // Check horizontal swipe gesture
      if (Math.abs(deltaX) >= SWIPE_THRESHOLD_PX && Math.abs(deltaX) > Math.abs(deltaY)) {
        const collapsed = isCollapsedRef.current;
        if (!collapsed && deltaX < -SWIPE_THRESHOLD_PX) {
          doCollapse();
          startXRef.current = null;
          startYRef.current = null;
        } else if (collapsed && deltaX > SWIPE_THRESHOLD_PX) {
          doExpand();
          startXRef.current = null;
          startYRef.current = null;
        }
      }
    };

    const handleDragEnd = () => {
      startXRef.current = null;
      startYRef.current = null;
    };

    // Pointer events
    const onPointerDown = (e: PointerEvent) => {
      handleDragStart(e.clientX, e.clientY);
    };
    const onPointerMove = (e: PointerEvent) => {
      handleDragMove(e.clientX, e.clientY);
    };
    const onPointerUp = () => {
      handleDragEnd();
    };

    // Touch events for mobile
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        handleDragStart(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        handleDragMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const onTouchEnd = () => {
      handleDragEnd();
    };

    sidebarEl.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);

    sidebarEl.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd);
    window.addEventListener("touchcancel", onTouchEnd);

    return () => {
      sidebarEl.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);

      sidebarEl.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [doCollapse, doExpand]);

  return {
    isCollapsed,
    isInstant,
    sidebarRef,
    expand: doExpand,
    collapse: doCollapse,
    toggle: doToggle,
  };
}
