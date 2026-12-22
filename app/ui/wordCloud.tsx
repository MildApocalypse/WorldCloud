'use client'
import { useEffect, useRef, useState } from 'react'
import AnimWord from './animWord';
import { Word } from '@/app/lib/classes/word';
import { incrementAngle } from '@/app/lib/utils';
import Vec2 from 'victor';
import { Helpers } from '@/app/lib/classes/helpers';
import { DebugHelpers } from '@/app/lib/classes/debugHelpers';
import { article } from '../lib/types';
import { WF } from './fonts';
import clsx from "clsx";

const maxSizeCategories = 11;   //the divisions of size for each word
const initialCellSize = 8; //the pixel size of each cell in the grid
const minSize = 400; //screen size before trying to shrink any further

const debug = process.env.NEXT_PUBLIC_DEBUG === 'true';
const stepDebug = process.env.NEXT_PUBLIC_STEPDEBUG === 'true';

export default function WordCloud({ clusters, setArticles }: {
    clusters: Array<[string, number, article[]]>
    setArticles: (articles: article[]) => void;
}) {
    if (clusters.length === 0) {
        throw new Error("No data sent to cloud builder.");
    }

    //console.log("render")

    //refs needed between renders for step-by-step debugging
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const angleRef = useRef<number>(0);
    const indexRef = useRef<number>(1);
    const addedWordsRef = useRef<Array<Word>>([]);
    const wordRef = useRef<Word>(null);
    const gridRef = useRef<Array<Array<Word | number>>>([])

    const [addedWords, updateAddedWords] = useState<Word[]>([]);
    const [helpers, setHelpers] = useState(new Helpers())

    const h = helpers;
    const dh = new DebugHelpers();
    dh.setSizes(h.cellSize, h.gridSize);

    const sorted = clusters.sort((a, b) => (b[1] - a[1]));
    const highest = sorted[0][1];
    const sizeCategories = Math.min(highest + 1, maxSizeCategories)
    const wordList: [string, number, article[]][] = sorted.map(([key, value, articles]) => [key, Math.pow((value / highest), 1.25) * sizeCategories + 0.7, articles]);

    function makeWordCloud(words: Word[]): Word[] {
        //need to form words before grid size is adjusted
        const preProcessedWords = words.map((word, index) => {
            return h.makeWord(wordList[index][0], wordList[index][1], wordList[index][2], word.selected, word.current)
        })

        let firstWord = preProcessedWords[0];

        if (firstWord && firstWord.cellSize.x > h.gridSize.x) {
            const adjustCellSize = Math.floor(h.elementSize.x / firstWord.cellSize.x)
            h.setSizes(h.elementSize, adjustCellSize);
            dh.setSizes(adjustCellSize, h.gridSize);
            h.remakeWord(firstWord);
        }

        let wordPool: Word[] = [];
        wordPool.push(firstWord);

        preProcessedWords.slice(1).forEach((word) => {
            h.remakeWord(word)
            if (word.current) { wordRef.current = word }
            const fitted = h.fitWord(word);

            if (fitted) wordPool.push(word)
        })

        let attempts = 0;
        while (attempts < 50) {
            attempts++
            const resize = squeeze(wordPool, h)
            if (resize[0]) break;
            wordPool = resize[1];
        }

        firstWord = wordPool[0]

        h.fillGrid(firstWord);

        firstWord.added = true;
        if (firstWord.current) { wordRef.current = firstWord }


        if (!stepDebug) {
            let angle = 0;
            let alternate = false;
            wordPool.slice(1).forEach((word) => {
                const startpos = new Vec2(word.location.x, word.location.y);
                let attemptAngle = angle

                while (attemptAngle - angle < 2 * Math.PI) {
                    word.added = addWord(word, alternate ? attemptAngle : attemptAngle + Math.PI, h)
                    if (word.current) { wordRef.current = word }
                    if (word.added) {
                        break;
                    }
                    attemptAngle = incrementAngle(attemptAngle)
                    word.move(startpos);
                }
                angle = incrementAngle(angle);
                alternate = !alternate;
            });
        }
        return wordPool;
    }

    //used to add one word at a time for debug purposes
    function addOne() {
        const h = helpers;

        if (h.grid.length === 0) {
            console.log('grid is not initialized');
            return;
        }
        const data = wordList[indexRef.current]
        const word = h.makeWord(data[0], data[1], data[2])
        if (!h.checkBounds(word)) {
            console.log('word %s was out of bounds when created: (%d, %d)', [word.content, word.location.x, word.location.y]);
            return;
        }
        const canvas = canvasRef.current
        if (!canvas) return;
        word.added = addWord(word, angleRef.current, h, dh, canvas)
        if (word.added) {
            dh.fillGrid(word, gridRef.current)
            indexRef.current += 1;
            updateAddedWords(prev => [...prev, word]);
        }
        angleRef.current = incrementAngle(angleRef.current);
    }

    function handleWordClick(word: Word) {
        word.current = true;
        word.selected = true;
        if (wordRef.current) {
            wordRef.current.current = false;
        }
        wordRef.current = word;
        setArticles(word.articles)
    }

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        let resizeTimer = setTimeout(() => { return });
        const observer = new ResizeObserver(() => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                console.log('res')
                const next = new Helpers();
                next.setSizes(new Vec2(Math.max(canvas.offsetWidth, minSize), Math.max(canvas.offsetHeight, minSize)), initialCellSize)
                setHelpers(next);
            }, 100);
        });
        observer.observe(canvas);
        document.fonts.load(`400 16px ${WF.style.fontFamily}`)
        return () => observer.disconnect();
    }, [])

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || helpers.elementSize.x === 0) return;

        let words: Word[] = []

        if (!addedWordsRef.current.length) {
            wordList.forEach(([content, value, articles]) => {
                words.push(h.makeWord(content, value, articles));
            });
            words[0].current = true;
            words[0].selected = true;
            setArticles(words[0].articles)
        }
        else {
            words = addedWordsRef.current
        }

        addedWordsRef.current = makeWordCloud(words);
        gridRef.current = h.grid;
        updateAddedWords(addedWordsRef.current)
    }, [helpers])

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || helpers.elementSize.x === 0) return;
        if (debug) {
            canvas.width = h.elementSize.x;
            canvas.height = h.elementSize.y;

            dh.clear(canvas);
            dh.drawGrid(canvas);
            dh.drawFilledCells(canvas, gridRef.current);
        }
    }, [addedWords])

    if (addedWords.length) {
        h.buildLines(addedWords)
    }

    return (
        <>
            <canvas
                ref={canvasRef}
                className='min-h-0 flex-1 w-full'
            />
            <WordCloudHTML words={addedWords} h={h} handleClick={handleWordClick}/>

            {stepDebug && <button
                className="h-10 w-30 shrink-0 px-4 py-2 bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700 active:bg-blue-800 transition-colors duration-200"
                onClick={addOne}>
                Add Word</button>}

        </>
    )
}

function WordCloudHTML({ words, h, handleClick}: {
    words: Word[],
    h: Helpers,
    handleClick: (word: Word) => void
}) {
    const [animate, setAnimate] = useState(true);
    const introDoneHandler = (i: number, length: number) => {
        if(i === length){
            setAnimate(false);
        }
    }

    const ratio: Vec2 = new Vec2(h.elementSize.x / h.gridSize.x, h.elementSize.y / h.gridSize.y);
    const mid = h.elementSize.y / 2;

    function convert(word: Word): Vec2 {
        const xEven = word.cellSize.x % 2;
        const yEven = word.cellSize.y % 2;
        const x = ((word.location.x + 1 - xEven + (word.cellSize.x / 2) % 1) * ratio.x) - (word.size.x / 2);
        const y = ((word.location.y + 1.5 - yEven + (word.cellSize.y / 2) % 1) * ratio.y) + (word.size.y / 2);
        return new Vec2(x, y);
    }
    const defs: React.ReactNode[] = [];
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
                        animationDelay: `${Math.abs(midDiff) / 10 * 20}ms`
                    }}></line>
            )
        })
        return (<div key={i}
            className={clsx('word-fade')}
            style={{ animationDelay: `${i * 20}ms`, visibility: word.added ? 'visible' : 'hidden' }}>
            <button
                onClick={() => handleClick(word)}
                style={{
                    position: 'absolute', left: position.x, top: h.elementSize.y - position.y,
                    fontSize: word.frequencyCategory * h.cellSize
                }}
                className={clsx(
                    WF.className,
                    `hover:underline overflow-hidden text-nowrap`,
                    word.selected && 'opacity-50',
                    word.current && 'opacity-100 underline',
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
        {buttons}
        <svg
            width={h.elementSize.x}
            height={h.elementSize.y}
            className="absolute inset-0 pointer-events-none"
            aria-hidden="true"
        >
            {defs}
            {lines}
        </svg>
    </>)
}

function addWord(word: Word, angle: number, h: Helpers, dh?: DebugHelpers, canvas?: HTMLCanvasElement): boolean {
    let attempts = 0;
    let alternate = true; //alternate is used to check each pair of opposite sides of the word for collisions
    let moved = true;

    //iteratively move word, resolving each collision until there are no more collisions or word is out of bounds
    while (attempts < 300) {
        const prev = moved;
        moved = h.moveWord(word, angle, alternate);

        if (stepDebug && dh && canvas) {
            dh.clear(canvas)
            dh.drawGrid(canvas)
            dh.drawFilledCells(canvas, h.grid)
            dh.drawCurrentSpace(canvas, word)
        }

        if (!h.checkBounds(word)) break;

        //we know there are no more collisions when the word has not moved after checking all sides for collisions
        if (!prev && !moved) {
            h.fillGrid(word);
            return true;
        }

        attempts++;
        alternate = !alternate;

    }
    return false
}

function squeeze(words: Word[], h: Helpers): [boolean, Word[]] {
    const min = 0.45;
    const max = 0.6;
    const maxLimit = 3;
    const maxFlatten = 0.5;

    const highest = words[0].frequencyCategory;
    const lowest = words[words.length - 1].frequencyCategory;

    const area = words.reduce((a, word) => a + (word.cellSize.x * word.cellSize.y), 0);
    const gridArea = h.gridSize.x * h.gridSize.y;

    const r = area / gridArea //percentage of canvas area covered by current word list

    //console.log("area: %d, grid area: %d, ratio: %d", area, gridArea, r)

    //want to be roughly between 50% and 70%, but give up if too big or small
    if (r >= min && r <= max || r >= maxLimit) { return [true, words]; }

    const grow = r < min; //1 = bring up smaller words, 0 = bring down

    if (grow) {
        if (lowest / highest >= maxFlatten) return [true, words];
    }

    words.forEach((word) => {
        const range = highest - lowest;
        const position = word.frequencyCategory - lowest;
        const adjustedValue = (grow ? position + (range - position) * 0.05 : position * 0.95) + lowest;
        h.remakeWord(word, undefined, adjustedValue)
    })

    return [false, words];
}