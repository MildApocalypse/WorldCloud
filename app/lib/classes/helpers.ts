import { Word } from '@/app/lib/classes/word';
import { Vec4, Direction, SideTests, article } from '@/app/lib/types';
import Vec2 from 'victor'
import { WF } from '@/app/ui/fonts';
import { decorLine } from './decorline';

const WFSize = 300;

export class Helpers {
    grid: Array<Array<Word | number>>
    gridSize: Vec2;
    gridMargin: number;
    elementSize: Vec2;
    cellSize: number
    horizontalLineFalloff: number
    verticalLineFalloff: number

    constructor() {
        this.gridMargin = 3;
        this.gridSize = new Vec2(0, 0);
        this.elementSize = new Vec2(0, 0);
        this.cellSize = 0;
        this.grid = [];
        this.horizontalLineFalloff = 5;
        this.verticalLineFalloff = 1;
    }

    setSizes(size: Vec2, cellSize: number) {
        this.elementSize = size;
        this.cellSize = cellSize;
        this.findGridSize();
        this.grid = Array.from({ length: this.gridSize.x }, () => Array(this.gridSize.y).fill(0));
    }

    findGridSize() {
        const xDiv = this.elementSize.x / this.cellSize;
        const yDiv = this.elementSize.y / this.cellSize;

        this.gridSize = new Vec2(Math.trunc(xDiv), Math.trunc(yDiv));
    }
    /**
     * iteratively moves words to find a place to put them in wordcloud.
     * @param word word to be added
     * @param angle the given direction the word is being moved in
     * @param alternate which side of the word is being checked for collisions
     * @returns return the word if word was placed or null if not
     */
    moveWord(word: Word, angle: number, alternate: boolean)
        : boolean {
        //get rough direction of angle: up, down, left or right
        const direction = new Vec2(Math.cos(angle), Math.sin(angle));

        const ratio = direction.x / direction.y;
        let cardinal: Direction = Direction.DOWN;
        if (Math.abs(ratio) < 1) {
            cardinal -= Math.max(0, Math.sign(direction.y));
        }
        else {
            cardinal = Direction.LEFT;
            cardinal += Math.max(0, Math.sign(direction.x));
        }

        //collision is checked by testing each cell occupied by the sides of the word. if 'alternate' is true,
        //we test the side equal and opposite the direction, e.g. up and down. if false, check the other two sides.
        let pushVector = new Vec2(0, 0); //the final vector that the word is moved by
        let cols: SideTests = {tests: new Set<Word>}
        if (alternate) {
            cols = this.checkCollision(word, cardinal);
        }
        else {
            cols = this.checkCollision(word, (cardinal + 2) % 4);
        }
        for (const entry of cols.tests) {
            const overlap = this.findOverlap(word, entry, direction)
            if (overlap) {
                const newVector = this.calculateMove(overlap, direction)
                //we will get some different results if the word is overlapping multiple boxes. we use the biggest one
                pushVector = pushVector.length() > newVector.length() ? pushVector : newVector;
            }
        }
        if (pushVector.isEqualTo(new Vec2(0, 0))) {
            return false
        }
        word.move(new Vec2(
            word.location.x + Math.round(pushVector.x) * Math.sign(direction.x), 
            word.location.y + Math.round(pushVector.y) * Math.sign(direction.y)));
        return true
    }

    /**
     * Check the grid cells covered along the given sides of the given word (either left/right or up/down sides). 
     * @param word the given word
     * @param cardinal the direction to check, if left/right check the horizontal sides, if up/down check the top and bottom sides
     * @returns a set of all hits and whether there are any hits on opposite sides of the word.
     */
    checkCollision(word: Word, cardinal: Direction): SideTests {
        const p1 = new Vec2(word.xSpan[0], word.ySpan[1]) //top left
        const p2 = new Vec2(word.xSpan[1], word.ySpan[1]) //top right
        const p3 = new Vec2(word.xSpan[0], word.ySpan[0]) //bottom left
        const p4 = new Vec2(word.xSpan[1], word.ySpan[0]) //bottom right

        if(!this.checkBounds(word)){
            console.log ("word (%s) out of bounds: gridsize %d, wordsize: %d, wordl: %d, wordr: %d",
                word.content,
                this.gridSize.x,
                word.cellSize.x,
                word.xSpan[0],
                word.xSpan[1]
            )}

        let side1: Set<Word>;
        let side2: Set<Word>;
        if (cardinal < Direction.LEFT) {
            side1 = this.testGrid(p1, p2); //top edge
            side2 = this.testGrid(p3, p4); //bottom edge
        }
        else {
            side1 = this.testGrid(p1, p3); //left edge
            side2 = this.testGrid(p2, p4); //right edge
        }
        const collisions = side1.union(side2);

        return { tests: collisions }
    }

    calculateMove(overlap: Vec4, direction: Vec2): Vec2 {

        const xLim = overlap.x;
        const yLim = overlap.y;

        //calucluate what final movement vector would be if x or y value were set to xLim or yLim, respectively
        const xRes = Math.abs((yLim / direction.y) * direction.x);
        const yRes = Math.abs((xLim / direction.x) * direction.y);

        //if result value is greater than corresponding limit value, discard. we add pos/neg signs later so we can round up first
        return (xRes <= xLim) ? new Vec2(xRes, yLim) : new Vec2(xLim, yRes);
    }

    /**
     * Amount of overlap between word 1 with word 2
     * @param word1 word being moved
     * @param word2 word being overlapped with
     * @param direction given direction word is being moved in
     * @returns amount of overlap (x, y) as well as which side the overlap is on(z, w) (0 = left/down, 1 = right/up)
     */
    findOverlap(word1: Word, word2: Word, direction: Vec2): Vec4 | null {
        
        const difference = word1.location.clone().subtract(word2.location)
        const x = Math.sign(direction.x) > 0 ? word2.xSpan[1] + 1 - word1.xSpan[0] : word1.xSpan[1] - (word2.xSpan[0] - 1);
        const y = Math.sign(direction.y) > 0 ? word2.ySpan[1] + 1 - word1.ySpan[0] : word1.ySpan[1] - (word2.ySpan[0] - 1);

        if (x >= 0 && x <= word1.cellSize.x + word2.cellSize.x + 1 && y >= 0 && y <= word1.cellSize.y + word2.cellSize.y + 1) {

            const overSidex = Math.max(0, Math.sign(difference.x))
            const overSidey = Math.max(0, Math.sign(difference.y))

            return { x: x, y: y, z: overSidex, w: overSidey }
        }
        return null;
    }

    /**
     * Calculates initial values for word constructor
     * @param content the string content
     * @param value the frequency of the word that will derive its size
     * @param articles articles in this cluster
     * @param selected if this word has been selected previously
     * @param current if this word is currently selected
     * @returns the created word
     */
    makeWord(content: string, value: number, articles: article[], selected?: boolean, current?: boolean): Word {
        const fontSize = (value * this.cellSize);
        const wordSize = this.measureWord(content, `${WFSize} ${fontSize}px ${WF.style.fontFamily}`)
        const cells = new Vec2(Math.ceil(wordSize.x / this.cellSize), Math.ceil(wordSize.y / this.cellSize))
        const center = new Vec2(Math.floor(this.gridSize.x / 2) - this.gridSize.x % 2, Math.floor(this.gridSize.y / 2) - this.gridSize.y % 2)

        const word: Word = new Word(content, articles, wordSize, cells, value, center);
        word.selected = selected ?? false;
        word.current = current ?? false;
        return word;
    }
    /**
     * recalculate word dimensions without making a new one
     * @param word the word to remake
     * @param content the new content of the word
     * @param value the new size of the word
     */
    remakeWord(word: Word, content?: string, value?: number){
        const fontSize = value? value * this.cellSize : word.frequencyCategory * this.cellSize;
        const wordSize = content? this.measureWord(content, `${WFSize} ${fontSize}px ${WF.style.fontFamily}`) : this.measureWord(word.content, `${WFSize} ${fontSize}px ${WF.style.fontFamily}`)
        const cells = new Vec2(Math.ceil(wordSize.x / this.cellSize), Math.ceil(wordSize.y / this.cellSize))
        const center = new Vec2(Math.floor(this.gridSize.x / 2) - this.gridSize.x % 2, Math.floor(this.gridSize.y / 2) - this.gridSize.y % 2)
        
        word.remake(content, wordSize, cells, value, center)
    }

    /**
     * find the screen pixel size of a word's bounding box
     * @param text string content of the word
     * @param font the font with px value the word will be written in
     * @returns 
     */
    measureWord(text: string, font: string): Vec2 {
        if (typeof OffscreenCanvas === 'undefined') return new Vec2(0,0);
        const canvas = new OffscreenCanvas(0, 0);
        const ctx = canvas.getContext('2d');
        if (!ctx) return new Vec2(0, 0);
        ctx.font = font;
        const metrics = ctx.measureText(text);

        return new Vec2(
            metrics.width,
            metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent, //.height gives actual height which depends on tall letters being used, we want full height.
        );
    }

    /**
     * Check if a word is not ovelapping the edge of the grid
     * @param word the word to check
     * @returns word is within bounds of grid
     */
    checkBounds(word: Word): boolean {
        if (word.xSpan[1] >= this.gridSize.x || word.xSpan[0] < 0
            || word.ySpan[1] >= this.gridSize.y - this.gridMargin || word.ySpan[0] < 0 + this.gridMargin) {
            return false;
        }
        return true;
    }

    fitWord(word: Word): boolean {
        word.move(new Vec2(Math.floor(this.gridSize.x / 2) - this.gridSize.x % 2, Math.floor(this.gridSize.y / 2) - this.gridSize.y % 2))
        while(word.cellSize.x > this.gridSize.x){
            if(word.frequencyCategory <= 1){
                console.log("%s could not fit, word size: %d, grid size: %d", word.content, word.cellSize.x, this.gridSize.x)
                return false;
            }
            this.remakeWord(word, undefined, word.frequencyCategory-1)
        }
        return true;
    }

    /**
     * given two point coordinates, test each cell (inclusive) between them 
     * @param p1 point 1
     * @param p2 point 2
     * @returns all the words that were overlapping these cells
     */
    testGrid(p1: Vec2, p2: Vec2): Set<Word> {
        const hits: Set<Word> = new Set<Word>();
        
        const [xStart, xEnd] = p1.x < p2.x ? 
        [Math.max(p1.x, 0), Math.min(p2.x, this.gridSize.x)] : 
        [Math.max(p2.x, 0), Math.min(p1.x, this.gridSize.x)];
        
        const [yStart, yEnd] = p1.y < p2.y ? 
        [Math.max(p1.y, 0), Math.min(p2.y, this.gridSize.y)] : 
        [Math.max(p2.y, 0), Math.min(p1.y, this.gridSize.y)];
        
        for (let i = xStart; i <= xEnd; ++i) {
            for (let j = yStart; j <= yEnd; ++j) {
                const index = this.grid[i]?.[this.gridSize.y - 1 - j];
                if (index && typeof (index) != 'number') {
                    hits.add(index)
                }
            }
        }
        return hits;
    }
    /**
     * set the cells of the grid at the location of the word to point to the given word
     * @param word 
     */
    fillGrid(word: Word) {
        for (let i = 0; i <= word.cellSize.x; ++i) {
            for (let j = 0; j <= word.cellSize.y; ++j) {
                const x = word.xSpan[0] + i;
                const y = word.ySpan[0] + j;
                if(x >= 0 && x < this.gridSize.x && y >= 0 && y < this.gridSize.y)
                this.grid[x][this.gridSize.y - y - 1] = word; //want 0,0 to be bottom left for ease of use
            }
        }
    }
    /**
     * build the decorative lines around each word in the word cloud. 
     * the calculated lines for each word are stored in the corresponding 
     * word object. only currently added words are calculated.
     * @param words the word cloud
     */
    buildLines(words: Word[]){

        const addedWords = words.filter((word)=> {return word.added})
        const sortedWords = addedWords.sort((a,b)=> {return a.location.y - b.location.y})
        const highest = sortedWords[sortedWords.length-1].ySpan[1];
        const lowest = sortedWords[0].ySpan[0];

        sortedWords.forEach((word)=>{
            word.lines = [];
            word.top = false;
            word.bottom = false;
            if(word.ySpan[0] !== lowest){
                const line: decorLine = new decorLine(new Vec2(word.xSpan[0], word.ySpan[0]), new Vec2(word.xSpan[1]+1, word.ySpan[0]), true)
                const f = this.checkLineCollision([line.start, line.end], this.horizontalLineFalloff)
                line.addFalloff(f)
                word.lines.push(line)
            }
            else{
                word.bottom = true;
                word.lines.push(new decorLine(new Vec2(word.xSpan[0], word.ySpan[0]), new Vec2(word.xSpan[0], word.ySpan[1]+1), false, this.verticalLineFalloff, 0))
                word.lines.push(new decorLine(new Vec2(word.xSpan[1]+1, word.ySpan[0]), new Vec2(word.xSpan[1]+1, word.ySpan[1]+1), false, this.verticalLineFalloff, 0))
            }
            if(word.ySpan[1] !== highest){
                const line: decorLine = new decorLine(new Vec2(word.xSpan[0], word.ySpan[1]+1), new Vec2(word.xSpan[1]+1, word.ySpan[1]+1), true)
                const f = this.checkLineCollision([line.start, line.end], this.horizontalLineFalloff)
                line.addFalloff(f)
                word.lines.push(line)
            }
            else{
                word.top = true;
                word.lines.push(new decorLine(new Vec2(word.xSpan[0], word.ySpan[0]), new Vec2(word.xSpan[0], word.ySpan[1]+1), false, 0, this.verticalLineFalloff))
                word.lines.push(new decorLine(new Vec2(word.xSpan[1]+1, word.ySpan[0]), new Vec2(word.xSpan[1]+1, word.ySpan[1]+1), false, 0, this.verticalLineFalloff))
            }

            if(word.ySpan[1] !== highest && word.ySpan[0] !== lowest){
                word.lines.push(new decorLine(new Vec2(word.xSpan[0], word.ySpan[0]), new Vec2(word.xSpan[0], word.ySpan[1]+1), false))
                word.lines.push(new decorLine(new Vec2(word.xSpan[1]+1, word.ySpan[0]), new Vec2(word.xSpan[1]+1, word.ySpan[1]+1), false))
            }
        }) 
    }

    checkLineCollision(line: [Vec2, Vec2], falloff: number): [number, number]{
        let left = 0;
        let right = 0;
        let countLeft = true;
        let countRight = true;
        for(let i = 0; i <= falloff; ++i){
            if(this.isOccupied(line[0].x-1-left, line[0].y)) countLeft = false;    
            if(countLeft) ++left;

            if(this.isOccupied(line[1].x+right, line[1].y)) countRight = false;
            if(countRight) ++right;
        }
        return [left, right]
    }

    isOccupied(x: number, y:number): boolean{
        const cell = this.grid[x]?.[this.gridSize.y-1-y];
        return typeof(cell)==="object";
    }
}