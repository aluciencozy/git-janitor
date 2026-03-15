#!/usr/bin/env node

import { intro, outro, select, isCancel } from '@clack/prompts';
import pc from 'picocolors';

async function main() {
  // Clear the terminal and start the UI
  console.clear();
  
  // intro() prints a styled header
  intro(pc.bgCyan(pc.black(' Git Janitor: Spring Cleaning ')));

  // select() creates an interactive menu navigated with arrow keys
  const action = await select({
    message: 'What would you like to do?',
    options: [
      { value: 'clean', label: 'Clean up merged branches' },
      { value: 'view', label: 'View active branches' },
      { value: 'exit', label: 'Exit' }
    ],
  });

  // Handle Ctrl+C gracefully
  if (isCancel(action) || action === 'exit') {
    outro(pc.gray('Exiting gracefully. See ya!'));
    process.exit(0);
  }

  if (action === 'clean') {
    console.log(pc.yellow('\nScanning git history... (Mocking this for now)\n'));
  }

  outro(pc.green('All done! Your repository is spotless.'));
}

main().catch(console.error);