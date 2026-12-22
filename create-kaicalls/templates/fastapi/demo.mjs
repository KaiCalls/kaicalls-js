import {spawnSync} from 'node:child_process'
for (const cmd of ['python3','python','py']){
  const result = spawnSync(cmd, ['-I','-B','demo.py'], {stdio:'inherit', cwd:import.meta.dirname})
  if(!result.error && result.status!==9009) process.exit(result.status ?? 1)
}
console.error('Install Python 3.10+ to run this offline check.')
process.exit(1)
