import { fileURLToPath } from 'node:url';
import * as sync from './volkswagen_id3_spec_sync.mjs';
import { runTechnicalRefresh, reportFailure } from './refresh_kia_specs.mjs';

runTechnicalRefresh({ sync, collector: fileURLToPath(new URL('./volkswagen_id3_specs_intake.py', import.meta.url)),
  defaultOutput: 'data/local/release-data/volkswagen-id3-trend' }).catch(reportFailure);
