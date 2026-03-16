#!/usr/bin/env node

import { intro, outro, select, isCancel, multiselect, confirm, spinner } from '@clack/prompts';
import pc from 'picocolors';

import { getLocalBranches, deleteBranches, getBranchGraph, getMergedBranches } from '../src/git.js';

async function main() {
  console.clear();
  intro(pc.bgCyan(pc.black(' Git Janitor: Spring Cleaning ')));

  let keepRunning = true;

  while (keepRunning) {
    const action = await select({
      message: 'What would you like to do?',
      options: [
        { value: 'prune', label: 'Auto Clean Merged Branches' },
        { value: 'clean', label: 'Clean up Branches' },
        { value: 'view', label: 'View active branches' },
        { value: 'exit', label: 'Exit' }
      ],
    });

    if (isCancel(action) || action === 'exit') {
      keepRunning = false;
      continue;
    }

    if (action === 'prune') {
      const mergedBranches = await getMergedBranches();

      if (!mergedBranches) {
        console.log(pc.red('There was an error fetching your merged branches :('));
        continue;
      }

      if (mergedBranches.length === 0) {
        console.log(pc.green('No merged branches found! Your repo is already clean.'));
        continue;
      }

      console.log(pc.yellow(`Found ${mergedBranches.length} merged branches. This will delete the following branches: \n${mergedBranches.join('\n')}.`));

      const isSure = await confirm({
        message: `Are you sure you want to delete ${mergedBranches.length} merged branches? This action cannot be undone!`,
        initialValue: false,
      });

      if (isSure) {
        const s = spinner();
        s.start('Deleting branches...');

        const failedDeletions = await deleteBranches(mergedBranches);

        if (failedDeletions.length > 0) {
          s.stop(pc.red(`Failed to delete the following branches: ${failedDeletions.join(', ')}. Please check if they are fully merged and try again.`));
        } else {
          s.stop('Branch deletion complete!');
        }
      } else {
        console.log(pc.green('Phew, crisis averted.'));
      }
    }

    if (action === 'clean') {
      const branches = await getLocalBranches();

      if (!branches) {
        console.log(pc.red('There was an error fetching your local branches :('));
        continue;
      } 
      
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
        console.log(pc.green('No inactive branches found! Your repo is already clean.'));
        continue;
      }

      const branchesToDelete = await multiselect({
        message: 'Which branches would you like to delete?',
        options: inactiveBranches,
        maxItems: 5,
      });

      if (isCancel(branchesToDelete)) {
        console.log(pc.gray('No branches were harmed. Returning to menu.'));
        continue;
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

    if (action === 'view') {
      const graph = await getBranchGraph();
      console.log('\n' + graph + '\n');
      
      await select({
        message: 'Press Enter to return to the main menu',
        options: [{ value: 'back', label: 'Go Back' }]
      });
    }
  }

  outro(pc.gray('Exiting gracefully. See ya!'));
}

main().catch(console.error);