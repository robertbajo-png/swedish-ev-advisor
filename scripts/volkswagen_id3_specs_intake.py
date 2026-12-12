"""Collect the Swedish ID.3 Neo Trend column, never the ID.3 family maximum."""
import argparse
import json
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path

from audit_catalog_sources import SourceFetcher

URL = 'https://www.volkswagen.se/sv/modeller/id3.html/__ui/tekniska-data.app'
ADAPTER = 'vw_se_id3_neo_trend_v1'
VARIANT = 'ID.3 Neo Trend'


class Tables(HTMLParser):
    def __init__(self):
        super().__init__()
        self.title = ''
        self.tables = {}
        self.table = self.cell = None

    def handle_starttag(self, tag, attrs):
        if tag == 'table':
            if self.table is not None:
                raise ValueError('Nested technical table')
            self.table = []
        elif tag == 'title' or self.table is not None and tag in ('caption', 'th', 'td'):
            self.cell = []
        elif tag == 'tr' and self.table is not None:
            self.table.append([])

    def handle_data(self, data):
        if self.cell is not None:
            self.cell.append(data)

    def handle_endtag(self, tag):
        if tag == 'table':
            self.table = None
        if tag not in ('title', 'caption', 'th', 'td') or self.cell is None:
            return
        value = ' '.join(''.join(self.cell).split())
        self.cell = None
        if tag == 'title':
            # Ignore later SVG logo titles.
            self.title = self.title or value
        elif tag == 'caption':
            if value in self.tables:
                raise ValueError('Duplicate technical table')
            self.tables[value] = self.table
        else:
            self.table[-1].append(value)


def extract(html, source):
    page = Tables()
    page.feed(html)
    page.close()
    if page.title != 'ID.3 Neo | Volkswagen Sverige':
        raise ValueError('Unexpected generation')

    def row(table, label):
        values, = [r[1:] for r in page.tables[table] if r and r[0] == label]
        return values

    def trend(table):
        trims = row(table, 'Trim level')
        index, = [i for i, trim in enumerate(trims) if trim == 'Trend']

        def cell(label):
            values = row(table, label)
            if len(values) != len(trims):
                raise ValueError('Column mismatch')
            return values[index]

        if cell('Power KW') != '125':
            raise ValueError('Unexpected motor')
        return cell

    combined = trend('Utsläpp och förbrukning')
    charging = trend('Mått/Vikter Trend')
    # Only the standard luggage volume is shared across trims.
    volume, = row('Bagageutrymme', 'Volym')
    evidence = {}
    facts = {}

    def add(field, label, value, unit):
        if not value.endswith(' ' + unit):
            raise ValueError('Unexpected unit')
        numeric = value.removesuffix(' ' + unit)
        fact = float(numeric.replace(',', '.')) if ',' in numeric else int(numeric)
        facts[field] = fact
        evidence[field] = {'value': fact, 'source_url': URL, 'source_hash': source['content_hash'],
                           'variant_name': VARIANT, 'quote': f'{VARIANT} | 125 kW | {label}: {value}'}

    add('wltp_range_km', 'Räckvidd, blandad', combined('Räckvidd, blandad'), 'km')
    add('wltp_consumption_kwh_100km', 'Blandad bränsleförbrukning',
        combined('Blandad bränsleförbrukning'), 'kWh/100 km')
    add('dc_charge_kw', 'Max laddeffekt DC', charging('Max laddeffekt DC'), 'kW')
    add('boot_liters', 'Bagageutrymme, Volym', volume, 'l')
    return {'adapter': ADAPTER, 'brand': 'Volkswagen', 'model': 'Id.3', 'variant_name': VARIANT,
            'source': source, 'extraction_confidence': 0.99, 'facts': facts, 'field_evidence': evidence,
            'source_resolution': 'Exact 125 kW Trend, mixed WLTP; no city, Life or Style figures.'}


def collect():
    result = SourceFetcher(timeout=25, document_parser=lambda body, _: body).fetch(URL, {'Volkswagen'})
    intake = {'adapter': ADAPTER, 'drafts': [], 'held': []}
    try:
        if result.get('status') != 'reachable' or result.get('final_url') != URL or result['http_status'] != 200:
            raise ValueError('Source unavailable')
        source = {key: result[key] for key in ('status', 'final_url', 'http_status', 'content_hash')}
        source['fetched_at'] = datetime.now(timezone.utc).isoformat()
        intake['drafts'].append(extract(result['document'].decode('utf-8'), source))
    except (ValueError, KeyError, IndexError) as error:
        intake['held'].append({'variant': VARIANT, 'reason': str(error)})
    return intake


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', type=Path, required=True)
    out = parser.parse_args().output
    out.mkdir(parents=True, exist_ok=True)
    result = collect()
    (out / 'intake.json').write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding='utf-8')
    print(json.dumps({'drafts': len(result['drafts']), 'held': result['held']}))
    if result['held']:
        raise SystemExit(1)
