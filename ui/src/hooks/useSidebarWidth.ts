import { useEffect, useRef, useState } from "react";

const STORAGE_KEY_WIDTH = "sidebarWidthPx";
const STORAGE_KEY_USER_RESIZED = "sidebarDidUserResize";

const FALLBACK_MIN_WIDTH_PX = 288;
const MAX_WIDTH_PX = 550;

interface UseSidebarWidthOptions {
    initialWidthRatio?: number;
    minWidthRatio?: number;
}

interface UseSidebarWidthResult {
    width: number;
    isResizing: boolean;
    onResizeStart: (event: React.MouseEvent<HTMLDivElement>) => void;
    onResizerDoubleClick: (event: React.MouseEvent<HTMLDivElement>) => void; // <-- NEW
}

export function useSidebarWidth(
    options: UseSidebarWidthOptions = {}
): UseSidebarWidthResult {
    const {
        initialWidthRatio = 0.15,
        minWidthRatio = 0.10,
    } = options;

    const clampWidth = (w: number) => {
        const minWidth = FALLBACK_MIN_WIDTH_PX;
        return Math.min(Math.max(w, minWidth), MAX_WIDTH_PX);
    };

    const computeDefaultWidth = () => {
        if (typeof window === "undefined") return FALLBACK_MIN_WIDTH_PX;

        const winWidth = window.innerWidth || 1200;
        const minWidth = Math.round(winWidth * minWidthRatio);

        return clampWidth(minWidth);
    };



    const [width, setWidth] = useState<number>(() => {
        if (typeof window === "undefined") return FALLBACK_MIN_WIDTH_PX;

        const stored = window.localStorage.getItem(STORAGE_KEY_WIDTH);
        if (stored) {
            const parsed = parseInt(stored, 10);
            if (!Number.isNaN(parsed) && parsed > 0) {
                return parsed;
            }
        }

        return computeDefaultWidth();
    });


    const [isResizing, setIsResizing] = useState(false);
    const startXRef = useRef<number | null>(null);
    const startWidthRef = useRef<number | null>(null);

    const persistWidth = (w: number) => {
        if (typeof window === "undefined") return;
        window.localStorage.setItem(STORAGE_KEY_WIDTH, String(w));
    };

    const markUserResized = () => {
        if (typeof window === "undefined") return;
        window.localStorage.setItem(STORAGE_KEY_USER_RESIZED, "true");
    };

    const hasUserResized = () => {
        if (typeof window === "undefined") return false;
        return window.localStorage.getItem(STORAGE_KEY_USER_RESIZED) === "true";
    };

    const handleMouseMove = (event: MouseEvent) => {
        if (!isResizing || startXRef.current === null || startWidthRef.current === null) {
            return;
        }

        const deltaX = event.clientX - startXRef.current;
        const newWidth = clampWidth(startWidthRef.current + deltaX);

        setWidth(newWidth);
    };

    const handleMouseUp = () => {
        if (!isResizing) return;
        setIsResizing(false);
        startXRef.current = null;
        startWidthRef.current = null;

        persistWidth(width);
        markUserResized();

        if (typeof document !== "undefined") {
            document.body.style.userSelect = "";
            document.body.style.cursor = "";
        }
    };

    const onResizeStart = (event: React.MouseEvent<HTMLDivElement>) => {
        event.preventDefault();

        setIsResizing(true);
        startXRef.current = event.clientX;
        startWidthRef.current = width;

        if (typeof document !== "undefined") {
            document.body.style.userSelect = "none";
            document.body.style.cursor = "col-resize";
        }
    };


    const onResizerDoubleClick = (event: React.MouseEvent<HTMLDivElement>) => {
        event.preventDefault();

        const defaultWidth = computeDefaultWidth();
        setWidth(defaultWidth);
        persistWidth(defaultWidth);

        if (typeof window !== "undefined") {
            window.localStorage.removeItem(STORAGE_KEY_USER_RESIZED);
        }
    };


    useEffect(() => {
        if (typeof window === "undefined") return;

        const mouseMoveHandler = (e: MouseEvent) => handleMouseMove(e);
        const mouseUpHandler = () => handleMouseUp();

        if (isResizing) {
            window.addEventListener("mousemove", mouseMoveHandler);
            window.addEventListener("mouseup", mouseUpHandler);
        }

        return () => {
            window.removeEventListener("mousemove", mouseMoveHandler);
            window.removeEventListener("mouseup", mouseUpHandler);
        };
    }, [isResizing, width]);

    useEffect(() => {
        if (typeof window === "undefined") return;
        if (hasUserResized()) return;

        const handleResize = () => {
            const winWidth = window.innerWidth || 1200;
            const minWidth = Math.round(winWidth * minWidthRatio);
            const initial = Math.round(winWidth * initialWidthRatio);
            const newWidth = clampWidth(minWidth);
            setWidth(newWidth);
        };

        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, [initialWidthRatio, minWidthRatio]);

    useEffect(() => {
        if (typeof window === "undefined") return;
        const stored = window.localStorage.getItem(STORAGE_KEY_WIDTH);
        if (!stored) {
            persistWidth(width);
        }
    }, []);

    return {
        width,
        isResizing,
        onResizeStart,
        onResizerDoubleClick,
    };
}
