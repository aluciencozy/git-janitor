import { exec } from 'node:child_process';
import { promisify } from 'node:util';

interface Branch {
  name: string;
  active: boolean;
  age: string;
}

const execAsync = promisify(exec);

export async function getBranchAge(branchName: string): Promise<string> {
  try {
    // Use git log to get the age of the last commit on the branch
    const { stdout } = await execAsync(`git log -1 --format="%cr" ${branchName}`);
    return stdout.trim();
  } catch (error) {
    return 'unknown age'; 
  }
}

export async function getLocalBranches(): Promise<Branch[] | undefined> {
  try {
    const { stdout } = await execAsync("git branch");

    const rawLines = stdout.split('\n').filter(line => line.trim() !== '');

    // Map over lines, parse them, and fetch ages
    const branchPromises = rawLines.map(async (line) => {
      const isSelected = line.trim().startsWith('*');
      const cleanName = line.replace('*', '').trim();
      
      const branchAge = await getBranchAge(cleanName);

      return {
        name: cleanName,
        active: isSelected,
        age: branchAge
      };
    });

    // Wait for all branch age fetches then return the array of branches
    return await Promise.all(branchPromises);
    
  } catch (error) {
    console.error('Error fetching local branches:', error);
  }
}

export async function deleteBranches(branches: string[], force: boolean = false): Promise<string[]> {
  const failedDeletions: string[] = [];

  for (const branch of branches) {
    try {
      await execAsync(`git branch -${force ? 'D' : 'd'} ${branch}`);
    } catch (error) {
      failedDeletions.push(branch);
    }
  }

  return failedDeletions;
}

export async function deleteRemoteBranches(branches: string[]): Promise<string[]> {
  const failedDeletions: string[] = [];

  for (const branch of branches) {
    try {
      await execAsync(`git push origin --delete ${branch}`);
    } catch (error) {
      failedDeletions.push(branch);
    }
  }

  return failedDeletions;
}

export async function getBranchGraph(): Promise<string> {
  try {
    const { stdout } = await execAsync("git log --graph --oneline --all --decorate --color=always");
    return stdout.trim();
  } catch (error) {
    return 'Could not generate branch graph. Ensure you are in a Git repository.';
  }
}

export async function getPrimaryBranch(): Promise<string> {
  try {
    const { stdout: localMain } = await execAsync('git branch --list main');
    if (localMain.trim()) return 'main';

    const { stdout: localMaster } = await execAsync('git branch --list master');
    if (localMaster.trim()) return 'master';

    const { stdout: configDefault } = await execAsync('git config --get init.defaultBranch');
    return configDefault.trim() || 'main';
  } catch {
    return 'main';
  }
}

export async function getMergedBranches(): Promise<string[] | undefined> {
  try {
    const primary = await getPrimaryBranch();

    const { stdout } = await execAsync(`git branch --merged ${primary}`);

    return stdout
      .split('\n')
      .map(line => line.replace('*', '').trim())
      .filter(branch => 
        branch !== '' && 
        branch !== primary && 
        branch !== 'main' && 
        branch !== 'master'
      );
  } catch (error) {
    console.error('Error fetching merged branches:', error);
  }
}

export async function hasRemoteOrigin(): Promise<boolean> {
  try {
    const { stdout } = await execAsync('git remote');
    return stdout.includes('origin');
  } catch {
    return false;
  }
}

export async function checkoutBranch(branch: string): Promise<boolean> {
  try {
    await execAsync(`git checkout ${branch}`);
    return true;
  } catch (error) {
    console.log("Error: Your local changes would be overwritten by checkout. Please commit or stash your changes before switching branches.");
    return false;
  }
}