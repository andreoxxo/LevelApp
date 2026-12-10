declare const tokens: {
  colors: Record<
    | 'yellow'
    | 'yellow-hover'
    | 'on-yellow'
    | 'bg'
    | 'surface'
    | 'raised'
    | 'border'
    | 'border-strong'
    | 'border-input'
    | 'text'
    | 'secondary'
    | 'muted'
    | 'white'
    | 'success'
    | 'error'
    | 'warning'
    | 'info'
    | 'scheduled'
    | 'in-progress'
    | 'wod-for-time'
    | 'wod-amrap'
    | 'wod-emom'
    | 'wod-tabata'
    | 'wod-strength'
    | 'wod-chipper'
    | 'wod-benchmark',
    string
  >;
  fonts: Record<'display' | 'sans', string[]>;
  radius: Record<'chip' | 'control' | 'card' | 'sheet' | 'icon', string>;
};

export = tokens;
