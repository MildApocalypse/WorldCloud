'use client'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

const GLYPHS = 'abcdefghijklmnopqrstuvwxyz0123456789#%&@$*+=?';
const rand = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];

const STAGGER = 30;     //time between each letter being added to word 
const SCRAMBLE = 200;   //time each letter spend cycling through random characters before settling on correct character
const TICK = 25;        //time spent between cycling to next random character

const QUERY = '(prefers-reduced-motion: reduce)';
const subscribe = (cb: () => void) => {
    const mq = window.matchMedia(QUERY);
    mq.addEventListener('change', cb);
    return () => mq.removeEventListener('change', cb);
};
const getSnapshot = () => window.matchMedia(QUERY).matches;
const getServerSnapshot = () => false;

export default function AnimWord({ text, delay = 0, play, onDone}: {
    text: string;
    delay?: number;
    play: boolean;
    onDone?: () => void;
}) {
    const reduced = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
    const animate = play && !reduced;

    // only holds in-flight scramble frames; blank until the loop writes the first one
    const [chars, setChars] = useState<string[]>([]);
    const onDoneRef = useRef(onDone);
    useEffect(() => { onDoneRef.current = onDone; });

    useEffect(() => {
        if (!play) return;
        if (reduced) { onDoneRef.current?.(); return; }

        const start = performance.now() + delay;
        let raf = 0;
        let lastTick = -Infinity;

        const frame = (now: number) => {
            if (now - lastTick >= TICK) {
                lastTick = now;
                const t = now - start;
                let done = true;
                const next = text.split('').map((ch, i) => {
                    if (ch === ' ') return ' ';
                    const local = t - i * STAGGER;
                    if (local < 0) { done = false; return ''; }
                    if (local >= SCRAMBLE) return ch;
                    done = false;
                    return rand();
                });
                setChars(next);
                if (done) { onDoneRef.current?.(); return; }
            }
            raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
        return () => cancelAnimationFrame(raf);
    }, [text, play, reduced, delay]);

    // derived during render: no state copy needed for the "not animating" cases
    const shown = animate
        ? text.split('').map((ch, i) => (ch === ' ' ? ' ' : chars[i] ?? ' ')).join('')
        : text;

    return (
        <>
            <span className="sr-only">{text}</span>
            <span aria-hidden="true" className="whitespace-pre">{shown}</span>
        </>
    );
}