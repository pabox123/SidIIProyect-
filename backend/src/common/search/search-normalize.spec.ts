import {
  normalize,
  tokenize,
  buildTitleSearch,
  buildTitleTokens,
  buildPrefixFilter,
  MAX_QUERY_LENGTH,
  MAX_QUERY_WORDS,
} from './search-normalize';

describe('search-normalize', () => {
  describe('normalize', () => {
    it('convierte a minúsculas', () => {
      expect(normalize('RÍO')).toBe('rio');
      expect(normalize('Río')).toBe('rio');
    });

    it('elimina tildes y diacríticos', () => {
      expect(normalize('estación')).toBe('estacion');
      expect(normalize('última')).toBe('ultima');
      expect(normalize('café')).toBe('cafe');
      expect(normalize('niño')).toBe('nino');
    });

    it('convierte ñ a n', () => {
      expect(normalize('niño')).toBe('nino');
      expect(normalize('ÑANDÚ')).toBe('nandu');
    });

    it('colapsa espacios múltiples', () => {
      expect(normalize('la   última   estación')).toBe('la ultima estacion');
    });

    it('recorta espacios al inicio y final', () => {
      expect(normalize('  río  ')).toBe('rio');
    });

    it('maneja texto vacío', () => {
      expect(normalize('')).toBe('');
      expect(normalize('   ')).toBe('');
    });

    it('mantiene signos de puntuación (solo quita diacríticos)', () => {
      expect(normalize('la última, estación!')).toBe('la ultima, estacion!');
      expect(normalize('¿cómo?')).toBe('¿como?');
    });
  });

  describe('tokenize', () => {
    it('separa por no alfanuméricos', () => {
      expect(tokenize('la última estación')).toEqual(['la', 'ultima', 'estacion']);
    });

    it('elimina duplicados', () => {
      expect(tokenize('río río')).toEqual(['rio']);
    });

    it('maneja texto vacío', () => {
      expect(tokenize('')).toEqual([]);
      expect(tokenize('!!!')).toEqual([]);
    });

    it('maneja ñ y tildes', () => {
      expect(tokenize('niño río')).toEqual(['nino', 'rio']);
    });
  });

  describe('buildTitleSearch', () => {
    it('genera titleSearch normalizado', () => {
      expect(buildTitleSearch('La última estación')).toBe('la ultima estacion');
      expect(buildTitleSearch('RÍO')).toBe('rio');
    });
  });

  describe('buildTitleTokens', () => {
    it('genera titleTokens únicos', () => {
      expect(buildTitleTokens('La última estación')).toEqual(['la', 'ultima', 'estacion']);
      expect(buildTitleTokens('Río de Plata')).toEqual(['rio', 'de', 'plata']);
    });
  });

  describe('buildPrefixFilter', () => {
    it('construye filtro $and con regex anclado para una palabra', () => {
      const filter = buildPrefixFilter('rio');
      expect(filter).toEqual({
        $and: [{ titleTokens: { $regex: '^rio' } }],
      });
    });

    it('construye filtro para múltiples palabras', () => {
      const filter = buildPrefixFilter('ult est');
      expect(filter).toEqual({
        $and: [
          { titleTokens: { $regex: '^ult' } },
          { titleTokens: { $regex: '^est' } },
        ],
      });
    });

    it('ignora mayúsculas y tildes en la consulta', () => {
      const filter = buildPrefixFilter('RÍO');
      expect(filter).toEqual({
        $and: [{ titleTokens: { $regex: '^rio' } }],
      });
    });

    it('divide por puntos y escapa cada token', () => {
      const filter = buildPrefixFilter('hola.mundo');
      expect(filter).toEqual({
        $and: [
          { titleTokens: { $regex: '^hola' } },
          { titleTokens: { $regex: '^mundo' } },
        ],
      });
    });

    it('divide por no alfanuméricos y escapa cada token', () => {
      const filter = buildPrefixFilter('a(b[c]');
      expect(filter).toEqual({
        $and: [
          { titleTokens: { $regex: '^a' } },
          { titleTokens: { $regex: '^b' } },
          { titleTokens: { $regex: '^c' } },
        ],
      });
    });

    it('limita a MAX_QUERY_LENGTH caracteres', () => {
      const longQuery = 'a'.repeat(150);
      const filter = buildPrefixFilter(longQuery);
      const words = Object.values(filter.$and as any[]).map((c: any) => c.titleTokens.$regex.slice(1));
      expect(words.join(' ').length).toBeLessThanOrEqual(MAX_QUERY_LENGTH);
    });

    it('limita a MAX_QUERY_WORDS palabras', () => {
      const filter = buildPrefixFilter('uno dos tres cuatro cinco seis');
      const conditions = filter.$and as any[];
      expect(conditions.length).toBe(MAX_QUERY_WORDS);
    });

    it('devuelve objeto vacío para consulta vacía', () => {
      expect(buildPrefixFilter('')).toEqual({});
      expect(buildPrefixFilter('   ')).toEqual({});
      expect(buildPrefixFilter('!!!')).toEqual({});
    });

    it('maneja palabras repetidas en la consulta', () => {
      const filter = buildPrefixFilter('rio rio');
      const conditions = filter.$and as any[];
      expect(conditions.length).toBe(1);
    });
  });
});