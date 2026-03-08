import React, { Component, ErrorInfo, ReactNode } from "react";
import { logger } from "../utils/logger";

interface Props {
    children?: ReactNode;
    fallback?: ReactNode;
    name?: string;
}

interface State {
    hasError: boolean;
    error: Error | null;
}

/**
 * A robust ErrorBoundary component with a premium dark-themed UI.
 * Prevents the entire application from crashing when a single component fails.
 */
export class ErrorBoundary extends Component<Props, State> {
    public state: State = {
        hasError: false,
        error: null
    };

    public static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error };
    }

    public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        logger.error(`Error in ${this.props.name || "Component"}:`, error, errorInfo);
    }

    private handleReset = () => {
        this.setState({ hasError: false, error: null });
    };

    public render() {
        if (this.state.hasError) {
            if (this.props.fallback) return this.props.fallback;

            return (
                <div style={{
                    height: "100%",
                    width: "100%",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "2rem",
                    background: "rgba(20, 20, 20, 0.8)",
                    backdropFilter: "blur(10px)",
                    color: "#fff",
                    textAlign: "center",
                    borderRadius: "12px",
                    border: "1px solid rgba(255, 255, 255, 0.1)",
                    boxShadow: "0 8px 32px rgba(0, 0, 0, 0.4)"
                }}>
                    <div style={{
                        fontSize: "3rem",
                        marginBottom: "1rem",
                        filter: "drop-shadow(0 0 10px rgba(255, 80, 80, 0.5))"
                    }}>
                        ⚠️
                    </div>
                    <h2 style={{
                        margin: "0 0 1rem",
                        fontSize: "1.5rem",
                        background: "linear-gradient(45deg, #ff416c, #ff4b2b)",
                        WebkitBackgroundClip: "text",
                        WebkitTextFillColor: "transparent"
                    }}>
                        Component Crash: {this.props.name || "UI Section"}
                    </h2>
                    <p style={{ opacity: 0.7, maxWidth: "400px", lineHeight: "1.5" }}>
                        An unexpected error occurred in this section of the interface.
                        The rest of the application should still be functional.
                    </p>

                    {this.state.error && (
                        <pre style={{
                            margin: "1.5rem 0",
                            padding: "1rem",
                            background: "rgba(0, 0, 0, 0.3)",
                            borderRadius: "6px",
                            fontSize: "0.8rem",
                            color: "#ff7b72",
                            maxWidth: "100%",
                            overflow: "auto",
                            textAlign: "left",
                            border: "1px solid rgba(255, 123, 114, 0.2)"
                        }}>
                            {this.state.error.message}
                        </pre>
                    )}

                    <button
                        onClick={this.handleReset}
                        style={{
                            padding: "0.8rem 1.5rem",
                            borderRadius: "8px",
                            border: "none",
                            background: "var(--dash-accent, #A3D957)",
                            color: "#000",
                            fontWeight: "bold",
                            cursor: "pointer",
                            transition: "transform 0.2s, background 0.2s",
                            boxShadow: "0 4px 15px rgba(163, 217, 87, 0.3)"
                        }}
                        onMouseOver={(e) => (e.currentTarget.style.background = "#b8e67a")}
                        onMouseOut={(e) => (e.currentTarget.style.background = "var(--dash-accent, #A3D957)")}
                        onMouseDown={(e) => (e.currentTarget.style.transform = "scale(0.95)")}
                        onMouseUp={(e) => (e.currentTarget.style.transform = "scale(1)")}
                    >
                        Attempt Recovery
                    </button>
                </div>
            );
        }

        return this.props.children;
    }
}
