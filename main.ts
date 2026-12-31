// Sandbox entrypoint (Node 22, no network, no secrets): copy the bind file
// PREDICTED.json from the repository root to /output/PREDICTED.json, byte for byte.
import { copyFileSync, mkdirSync } from 'node:fs';

mkdirSync('/output', { recursive: true });
copyFileSync('/bot/PREDICTED.json', '/output/PREDICTED.json');
