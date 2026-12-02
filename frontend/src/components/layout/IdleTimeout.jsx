
import { useEffect } from "react";

const IDLE_TIMEOUT = 30 * 60 * 1000; // 30 minutes

function IdleTimeout({ onLogout }) {
    useEffect(() => {
        let timeoutId;

        const resetTimer = () => {
            clearTimeout(timeoutId);

            timeoutId = setTimeout(() => {
                alert("You have been logged out due to 30 minutes of inactivity.");
                onLogout();
            }, IDLE_TIMEOUT);
        };

        const activityEvents = [
            "mousemove",
            "mousedown",
            "keydown",
            "scroll",
            "touchstart",
            "click"
        ];

        activityEvents.forEach((event) => {
            window.addEventListener(event, resetTimer);
        });

        resetTimer();

        return () => {
            clearTimeout(timeoutId);

            activityEvents.forEach((event) => {
                window.removeEventListener(event, resetTimer);
            });
        };
    }, [onLogout]);

    return null;
}

export default IdleTimeout;
