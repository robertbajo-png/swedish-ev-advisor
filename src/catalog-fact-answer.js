// Exact, named-model catalogue questions. Preserve the variant behind every metric.
export function catalogFactAnswer(prompt, cars, comparison = [], groupLabel = 'de valda bilarna') {
  const clean = text => text.toLocaleLowerCase('sv-SE').trim().replace(/[?!.,]+$/, '').replace(/\s+/g, ' ');
  const question = clean(prompt).replace(/ enligt wltp$/, '');
  const patterns = [
    { field: 'towingVerified', label: 'Dragvikt', unit: 'kg', match: /^(?:(?:vad|hur mycket) (?:får|kan) (.+?) dra|(?:vad är )?dragvikt(?:en)? (?:för|på) (.+)|(?:vad är )?(.+?)(?::s|s) dragvikt|vilken dragvikt har (.+)|vad har (.+) för dragvikt)$/ },
    { field: 'rangeVerified', label: 'WLTP-räckvidd', unit: 'km', match: /^(?:hur långt (?:når|kör|kommer) (.+)|(?:vad är )?räckvidd(?:en)? (?:för|på) (.+)|(?:vad är )?(.+?)(?::s|s) räckvidd|(?:vilken|hur lång) räckvidd har (.+)|vad har (.+) för räckvidd)$/ },
  ];
  for (const { field, label, unit, match } of patterns) {
    const example = field === 'towingVerified' ? 'vilken drar tyngst släp' : 'vilken når längst';
    const subject = question === example ? 'bilarna' : question.match(match)?.slice(1).find(Boolean);
    if (!subject) continue;
    const name = subject.replace(/^en /, '');
    const group = /^(?:bilarna|de båda bilarna|båda(?: bilarna)?|de valda bilarna)$/.test(name);
    const matches = group ? comparison : cars.filter(car => [car.brand + ' ' + car.canonicalModel, car.canonicalModel, car.brand + ' ' + car.model].some(text => clean(text) === name));
    if (!matches.length) return {mode: 'catalog_unknown', summary: 'Ange bilmärke och modell för att se ' + label.toLocaleLowerCase('sv-SE') + ' för rätt bilversion.', shortlist: []};
    const rows = matches.slice(0, 3);
    return {
      mode: 'catalog_fact',
      summary: group ? label + ' för ' + groupLabel + ': ' + rows.map(car => car.brand + ' ' + car.canonicalModel).join(', ') + '.' : matches.length > 1 ? 'Uppgiften beror på bilversion. ' + label + ' för ' + rows.length + ' av ' + matches.length + ' katalogversioner visas nedan.' : label + ' för den katalogförda versionen visas nedan.',
      shortlist: rows.map(car => ({
        canonicalKey: car.canonicalKey,
        reasons: [label + ': ' + (car[field] == null ? 'uppgift saknas' : field === 'rangeVerified' && car.rangeInterval ? car.rangeInterval : car[field].toLocaleString('sv-SE') + ' ' + unit)],
        tradeoffs: [field === 'towingVerified' ? 'Dragvikten gäller versionen med rätt utrustning. Kontrollera tillval och registreringsbevis.' : car.rangeIsTarget ? 'Tillverkaren anger ett räckviddsmål.' : 'WLTP är ett standardiserat testvärde.'],
      })),
    };
  }
  return null;
}
