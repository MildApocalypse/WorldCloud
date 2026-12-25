import Vec2 from 'victor'
import { getRange } from '../utils'
import { article } from '../types'
import { decorLine } from './decorline'
export class Word{
    content: string
    articles: article[]
    size: Vec2//pixel size
    cellSize: Vec2 //cell size
    frequencyCategory: number //class of frequency
    location: Vec2 //cell coordinates
    xSpan: [number, number] //0 - left, 1 - right
    ySpan: [number, number] //0 - bottom, 1 - top
    selected: boolean //has been selected now or previously
    current: boolean //is currently selected
    added: boolean //added to the word cloud
    lines: Array<decorLine> // decorative lines around the word
    top: boolean //if word is at top of word cloud
    bottom: boolean //if word is at bottom of word cloud

    constructor(content: string, articles: article[], size: Vec2, cellSize: Vec2, freq: number, loc: Vec2 ){
        this.content = content;
        this.articles = articles;
        this.size = size;
        this.cellSize = cellSize;
        this.frequencyCategory = freq;
        this.location = loc;
        this.xSpan = getRange(this.location.x, this.cellSize.x);
        this.ySpan = getRange(this.location.y, this.cellSize.y);
        this.selected = false;
        this.current = false;
        this.added = false;
        this.lines = [];
        this.top = false;
        this.bottom = false;

        this.adjustCellsize();
    }

    remake(content?:string, size?: Vec2, cellSize?: Vec2, freq?: number, loc?: Vec2){
        if(content) this.content = content;
        if(size) this.size = size;
        if(cellSize) this.cellSize = cellSize;
        if(freq) this.frequencyCategory = freq;
        if(loc){this.move(loc)}else{this.move(this.location)}
    }

    adjustCellsize(){
        this.cellSize = new Vec2(this.xSpan[1] - this.xSpan[0], this.ySpan[1] - this.ySpan[0])
    }

    move(vector: Vec2){
        this.location = vector;
        this.xSpan = getRange(this.location.x, this.cellSize.x);
        this.ySpan = getRange(this.location.y, this.cellSize.y);
        this.adjustCellsize();
    }
}