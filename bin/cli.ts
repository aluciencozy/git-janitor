#!/usr/bin/env node

import { intro, outro, select, isCancel, multiselect, confirm, spinner } from '@clack/prompts';
import pc from 'picocolors';

import { getLocalBranches, deleteBranches } from '../src/git.js';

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
    const branches = await getLocalBranches();

    if (!branches) {
      outro(pc.red('There was an error fetching your local branches :('));
      process.exit(0);
    } else {
      const inactiveBranches = branches
        .filter((branch) => !branch.active)
        .map((branch) => {
        return {
          value: branch.name,
          label: branch.name,
          hint: `Last commit was ${branch.age} ago`
        }
      });

      if (inactiveBranches.length === 0) {
        outro(pc.green('No inactive branches found! Your repo is already clean.'));
        process.exit(0);
      }

      const branchesToDelete = await multiselect({
        message: 'Which branches would you like to delete?',
        options: inactiveBranches,
        maxItems: 5,
      });

      if (isCancel(branchesToDelete)) {
        outro(pc.gray('No branches were harmed. Exiting gracefully.'));
        process.exit(0);
      }

      const isSure = await confirm({
        message: `Are you sure you want to delete ${branchesToDelete.length} branches? This action cannot be undone!`,
        initialValue: false,
      })

      if (isSure) {
        const s = spinner();
        s.start('Deleting branches...');

        const failedDeletions = await deleteBranches(branchesToDelete);

        if (failedDeletions.length > 0) {
          s.stop(pc.red(`Failed to delete the following branches: ${failedDeletions.join(', ')}. Please check if they are fully merged and try again.`));
        } else {
          s.stop('Branch deletion complete!');
        }
      } else {
        console.log(pc.green('Phew, crisis averted.'));
      }
    }
  }

  if (action === 'view') {
    const branches = await getLocalBranches();
    console.log(branches);
  }

  outro(pc.green('All done! Your repository is spotless.'));
}

main().catch(console.error);