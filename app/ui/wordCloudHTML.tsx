import { Word } from "../lib/classes/word";
import { Helpers } from "../lib/classes/helpers";
import Vec2 from 'victor';
import { Vec4 } from "../lib/types";
import AnimWord from "./animWord";
import { useState } from "react";
import clsx from "clsx";
import { WF } from './fonts';

export default function WordCloudHTML({ words, h, handleClick}: {
    words: Word[],
    h: Helpers,
    handleClick: (word: Word) => void
}) {

    const [animate, setAnimate] = useState(true);
    const [hovered, setHovered] = useState<number | null>(null)

    const introDoneHandler = (i: number, length: number) => {
        if(i === length){
            setAnimate(false);
        }
    }

    const ratio: Vec2 = new Vec2(h.elementSize.x / h.gridSize.x, h.elementSize.y / h.gridSize.y);
    const mid = h.elementSize.y / 2;
    const highlightMargin = 5

    function convert(word: Word): Vec4 {
        const x = word.xSpan[0]*ratio.x;
        const y = (word.ySpan[1]+1)*ratio.y;
        const w = (word.xSpan[1] - word.xSpan[0]+1) * ratio.x;
        const h = (word.ySpan[1] - word.ySpan[0]+1) * ratio.y;
        return {x:x, y:y, z:w, w:h}
    }
    const defs: React.ReactNode[] = [];
    const boxes: React.ReactNode[] = [];
    const lines: React.ReactNode[] = [];
    const addedWords = words.filter((word) => { return word.added })

    const buttons = addedWords.map((word, i) => {
        const position = convert(word);
        word.lines.forEach((line, j) => {
            const id = i.toString() + String.fromCharCode('a'.charCodeAt(0) + j)
            let stroke = '#FCDDFF';
            const x1 = line.start.x * ratio.x;
            const x2 = line.end.x * ratio.x
            const y1 = h.elementSize.y - line.start.y * ratio.y;
            const y2 = h.elementSize.y - line.end.y * ratio.y;
            let length = line.end.x - line.start.x;

            let fs = 0;
            let fe = 0;

            if (line.horizontal) {
                fs = line.startFalloff < h.horizontalLineFalloff ? 0 : line.startFalloff / length;
                fe = line.endFalloff < h.horizontalLineFalloff ? 0 : line.endFalloff / length;
            }
            else {
                length = line.end.y - line.start.y;
                fs = line.startFalloff < h.verticalLineFalloff ? 0 : line.startFalloff / length;
                fe = line.endFalloff < h.verticalLineFalloff ? 0 : line.endFalloff / length;
            }

            const url = `fade-${id}`
            defs.push(
                <linearGradient
                    key={id}
                    id={url}
                    gradientUnits='userSpaceOnUse'
                    x1={x1} x2={x2} y1={y1} y2={y2}
                >
                    <stop offset={0} stopColor={stroke} stopOpacity={fs ? 0 : 1} />
                    <stop offset={fs} stopColor={stroke} stopOpacity={1} />
                    <stop offset={1 - fe} stopColor={stroke} stopOpacity={1} />
                    <stop offset={1} stopColor={stroke} stopOpacity={fe ? 0 : 1} />
                </linearGradient>
            )
            stroke = `url(#${url})`;
            const midDiff = mid - (y1 + y2) / 2
            const side = Math.sign(midDiff);

            lines.push(
                <line
                    key={id} x1={x1} x2={x2} y1={y1} y2={y2}
                    stroke={stroke}
                    strokeWidth={1}
                    className={animate ? line.horizontal ? 'line-grow-x' : 'line-grow-y' : undefined}
                    style={{
                        transformOrigin: line.horizontal ? `${(x1 + x2) / 2}px ${(y1 + y2) / 2}px` : (side + 1) ? `${x1}px ${y1}px` : `${x1}px ${y2}px`,
                        animationDelay: `${Math.abs(midDiff) / 10 * 20}ms`,
                    }}></line>
            )
        })
        const url = `grad-${i}`;
        const falloff =  h.verticalLineFalloff*ratio.y
        const x = position.x + highlightMargin;
        const y = h.elementSize.y - (position.y - highlightMargin + (word.top?falloff : 0));
        const width = position.z - highlightMargin*2;
        const height = position.w + ((word.top || word.bottom)? falloff : 0) - highlightMargin*2;
        if(word.bottom || word.top){
            defs.push(
                <linearGradient
                key={i}
                id={url}
                gradientUnits='userSpaceOnUse'
                x1={x} x2={x} y1={y} y2={y+height}
                >
                    <stop offset={0}   style={{ stopColor: 'var(--color-highlight)' }} stopOpacity={word.top ? 0 : 1} />
                    <stop offset={0.3} style={{ stopColor: 'var(--color-highlight)' }} stopOpacity={1} />
                    <stop offset={0.7} style={{ stopColor: 'var(--color-highlight)' }} stopOpacity={1} />
                    <stop offset={1}   style={{ stopColor: 'var(--color-highlight)' }} stopOpacity={word.bottom ? 0 : 1} />
                </linearGradient>
            )
        }
        boxes.push(
        <rect
            key ={i} 
            x={x} y={y} width={width} height={height}
            fill={(word.top || word.bottom)? `url(#${url})` : "var(--color-highlight)"}
            style={{ opacity: hovered === i? 0.8:0}}
        ></rect>
        )
        return (<div key={i}
            onMouseEnter={() => setHovered(i)}
            onMouseLeave={() => setHovered(null)}

            className={clsx('word-fade')}
            style={{ animationDelay: `${i * 20}ms`, visibility: word.added ? 'visible' : 'hidden' }}>
            <button
                onClick={() => handleClick(word)}
                style={{
                    position: 'absolute', left: position.x, top: h.elementSize.y - position.y, width: position.z, height: position.w,
                    fontSize: word.frequencyCategory * h.cellSize
                }}
                className={clsx(
                    WF.className,
                    `hover:text-selected overflow-hidden text-nowrap`,
                    word.selected && 'opacity-50',
                    word.current && 'text-selected bg-highlight opacity-100 underline',
                )}>

                <AnimWord
                    text={word.content}
                    delay={i * 20}
                    play={animate}
                    onDone={(() => { introDoneHandler(i, addedWords.length-1) })}
                />

            </button>
        </div>

        )
    })

    return (<>
        <svg
            width={h.elementSize.x}
            height={h.elementSize.y}
            className="absolute inset-0 pointer-events-none"
            aria-hidden="true"
        >
            {defs}
            {lines}
            {boxes}
        </svg>
        {buttons}
    </>)
}
