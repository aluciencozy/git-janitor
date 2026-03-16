#!/usr/bin/env node

import { intro, outro, select, isCancel, multiselect, confirm, spinner } from '@clack/prompts';
import pc from 'picocolors';
import figlet from 'figlet';

import { getLocalBranches, deleteBranches, getBranchGraph, getMergedBranches, deleteRemoteBranches, hasRemoteOrigin, checkoutBranch } from '../src/git.js';

async function main() {
  console.clear();

  console.log(pc.magenta(figlet.textSync('Git Janitor', { font: 'Standard' })));
  intro(pc.bgCyan(pc.black(' Spring Cleaning ')));

  let keepRunning = true;

  while (keepRunning) {
    const action = await select({
      message: 'What would you like to do?',
      options: [
        { value: 'prune', label: 'Auto Clean Merged Branches' },
        { value: 'soft', label: 'Soft Delete Branches' },
        { value: 'force', label: 'Force Delete Branches' },
        { value: 'view', label: 'View active branches' },
        { value: 'checkout', label: 'Switch branches' },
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

          const successfullyDeleted = mergedBranches.filter(branch => !failedDeletions.includes(branch));
          const hasOrigin = await hasRemoteOrigin();

          if (hasOrigin && successfullyDeleted.length > 0) {
            const syncRemote = await confirm({
              message: `Do you also want to delete these ${successfullyDeleted.length} branches from the remote repository (origin)?`,
              initialValue: false,
            })

            if (syncRemote) {
              const s2 = spinner();
              s2.start('Deleting branches from remote...');

              const failedRemote = await deleteRemoteBranches(successfullyDeleted);

              if (failedRemote.length > 0) {
                s2.stop(pc.red(`Failed to delete the following remote branches: ${failedRemote.join(', ')}.`));
              } else {
                s2.stop('Remote branch deletion complete!');
              }
            }
          }
        } else {
          s.stop('Branch deletion complete!');
        }
      } else {
        console.log(pc.green('Phew, crisis averted.'));
      }
    }

    if (action === 'soft' || action === 'force') {
      const branches = await getLocalBranches();

      if (!branches) {
        console.log(pc.red('There was an error fetching your local branches :('));
        continue;
      } 
      
      const inactiveBranches = branches
        .filter((branch) => !branch.active && branch.name !== 'main' && branch.name !== 'master')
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

        const failedDeletions = await deleteBranches(branchesToDelete, action === 'force');

        if (failedDeletions.length > 0) {
          s.stop(pc.red(`Failed to delete the following branches: ${failedDeletions.join(', ')}.`));
        } else {
          s.stop('Branch deletion complete!');
        }

        const successfullyDeleted = branchesToDelete.filter(branch => !failedDeletions.includes(branch));
        const hasOrigin = await hasRemoteOrigin();

        if (hasOrigin && successfullyDeleted.length > 0) {
          const syncRemote = await confirm({
            message: `Do you also want to delete these ${successfullyDeleted.length} branches from the remote repository (origin)?`,
            initialValue: false,
          })

          if (syncRemote) {
            const s2 = spinner();
            s2.start('Deleting branches from remote...');

            const failedRemote = await deleteRemoteBranches(successfullyDeleted);

            if (failedRemote.length > 0) {
              s2.stop(pc.red(`Failed to delete the following remote branches: ${failedRemote.join(', ')}.`));
            } else {
              s2.stop('Remote branch deletion complete!');
            }
          }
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

    if (action === 'checkout') {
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
            hint: `Last commit was ${branch.age}`
          }
        });

      if (inactiveBranches.length === 0) {
        console.log(pc.green('There are no branches to switch to! Returning to menu.'));
        continue;
      }
      
      const branchToCheckout = await select({
        message: 'Which branch would you like to switch to?',
        options: inactiveBranches,
      });

      if (isCancel(branchToCheckout)) {
        console.log(pc.gray('Staying put. Returning to menu.'));
        continue;
      }

      const s = spinner();
      s.start(`Switching to branch ${branchToCheckout}...`);

      const success = await checkoutBranch(branchToCheckout);

      if (success) {
        s.stop(pc.green(`Successfully switched to branch ${branchToCheckout}!`));
      } else {
        s.stop(pc.red('Failed to switch branches. Please ensure you have committed or stashed your changes before trying to switch branches.'));
      }
    }
  }

  outro(pc.gray('Exiting gracefully. See ya!'));
}

main().catch(console.error);