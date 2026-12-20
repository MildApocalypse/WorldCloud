import Vec2 from 'victor'

export class decorLine{
    start: Vec2;
    end: Vec2;
    horizontal: boolean;
    startFalloff: number;
    endFalloff: number;
    constructor(start: Vec2, end: Vec2, horizontal: boolean, sFalloff?: number, eFalloff?: number){
        this.start = start;
        this.end = end;
        this.horizontal = horizontal;
        if(sFalloff){
            this.startFalloff = sFalloff;
            if(horizontal){
                start.x -= sFalloff;
            }
            else{
                start.y -= sFalloff;
            }
        }
        else{
            this.startFalloff = 0;
        }
        if(eFalloff){
            this.endFalloff = eFalloff;
            if(horizontal){
                end.x += eFalloff;
            }
            else{
                end.y += eFalloff;
            }
        }
        else{
            this.endFalloff = 0;
        }
    }

    addFalloff(falloff: [number, number]){
        this.startFalloff = falloff[0];
        this.endFalloff = falloff[1]+1;
        this.start.x -= falloff[0];
        this.end.x += falloff[1];
    }
}