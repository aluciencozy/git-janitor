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

    // Split text and remove empty junk lines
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

export async function deleteBranches(branches: string[]) {
  const failedDeletions: string[] = [];

  for (const branch of branches) {
    try {
      await execAsync(`git branch -d ${branch}`);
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