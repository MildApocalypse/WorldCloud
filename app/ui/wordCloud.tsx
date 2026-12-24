'use client'
import { useEffect, useRef, useState } from 'react'
import { Word } from '@/app/lib/classes/word';
import { incrementAngle } from '@/app/lib/utils';
import Vec2 from 'victor';
import { Helpers } from '@/app/lib/classes/helpers';
import { DebugHelpers } from '@/app/lib/classes/debugHelpers';
import { article } from '../lib/types';
import { WF } from './fonts';
import WordCloudHTML from './wordCloudHTML';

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
            const resize = smooth(wordPool, h)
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

function smooth(words: Word[], h: Helpers): [boolean, Word[]] {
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