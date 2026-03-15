import { exec } from 'node:child_process';
import { promisify } from 'node:util';

const execAsync = promisify(exec);

export async function getLocalBranches(): Promise<{ name: string, active: boolean }[] | undefined> {
  try {
    const { stdout } = await execAsync("git branch");

    const branches = stdout
      .split('\n')
      .map((branch) => {
        const isSelected = branch.trim().startsWith('*');
        const cleanName = branch.replace('*', '').trim();

        return {
          name: cleanName,
          active: isSelected
        };
      })
      .filter(branch => branch.name !== '');

    return branches;
  } catch (error) {
    console.error('Error fetching local branches:', error);
  }
}