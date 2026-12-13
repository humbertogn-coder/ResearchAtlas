---
title: "Python and Linux: first steps"
summary: "Move around a Linux system, inspect text output and write a small Python script that turns a log file into numbers you can trust."
level: introductory
estimated_minutes: 25
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Navigate directories and inspect text files from the shell.
  - Combine small commands with pipes instead of opening files by hand.
  - Write a Python script that parses a log file and reports a summary.
  - Explain why heavy work does not belong on a cluster login node.
assumptions:
  - You have access to a Linux shell (a cluster account, WSL2 on Windows, or macOS Terminal).
  - Python 3.9 or newer is available as `python` or `python3`.
  - The sample log in this lesson is synthetic and exists only for practice.
references:
  - id: python-tutorial
    citation: "Python Software Foundation. The Python Tutorial."
    url: "https://docs.python.org/3/tutorial/"
  - id: bash-manual
    citation: "Free Software Foundation. GNU Bash Reference Manual."
    url: "https://www.gnu.org/software/bash/manual/"
  - id: swc-shell
    citation: "The Carpentries. The Unix Shell (Software Carpentry lesson), CC BY 4.0."
    url: "https://swcarpentry.github.io/shell-novice/"
---

## Concept

Most computational research produces plain text: input files, logs, tables of numbers. Two tools let you work with that text quickly and repeatably.

The **shell** is where you move between directories, look inside files and chain small commands together. **Python** takes over when a task needs real logic: parsing, arithmetic, plots.

The habit that matters is writing the steps down as commands and scripts. A command you can re-run is a record of what you did. A value you copied by hand out of a log file is not.

## Theory

A few ideas explain most of what you will meet in the first weeks.

**Everything has a path.** `pwd` prints where you are, `ls -l` lists what is there, and `cd` moves you. Paths starting with `/` are absolute; everything else is relative to the current directory. `~` is your home directory.

**Commands are small and composable.** `grep` selects lines, `head` and `tail` take the start or end of a file, `wc -l` counts lines, `sort` orders them. The pipe `|` sends the output of one command into the next, so `grep '^step' run.log | tail -n 1` means "the last line that starts with step".

**Exit codes tell you whether a command worked.** Zero means success. `echo $?` shows the code of the previous command, and `&&` runs the next command only if the previous one succeeded.

**Scripts make analysis repeatable.** A Python script that reads a log and prints a summary gives the same answer tomorrow, on the cluster, and for the next student.

**Shared machines have rules.** A cluster login node is shared by everyone who is connected. Editing files, submitting jobs and short checks belong there. Long or parallel calculations belong in the batch system, which is covered in a later lesson.

## Code

The script below reads a log file, keeps only lines of the form `step <n> energy <value>`, and prints a short summary. Parsing and summarizing are separate functions so each can be tested on its own.

{{example:summarize_log.py}}

## Example

Save the synthetic log below as `run.log` and the script above as `summarize_log.py` in the same directory.

```text
# SYNTHETIC demo log for the ResearchAtlas lesson. Not from a real calculation.
job started on node demo-node-01
step 0 energy -41.2000
step 10 energy -42.9150
step 20 energy -43.4021
warning: checkpoint written
step 30 energy -43.5512
step 40 energy -43.5540
job finished
```

First look at it from the shell:

```bash
grep -c '^step' run.log        # count the energy lines: 5
grep '^step' run.log | tail -n 2
grep -i 'warning' run.log
```

Then let Python do the arithmetic:

```bash
python summarize_log.py run.log
```

```text
lines with an energy : 5
steps covered        : 0 to 40
last energy          : -43.5540
lowest energy        : -43.5540
change in last step  : -0.0028
```

The last line is the useful one: the energy changed by 0.0028 between the final two reports, which is far smaller than the first change of 1.7150. Whether that counts as converged depends on the tolerance your method needs. Deciding that is the subject of the DFT lesson.

Try it yourself: change the script so that it also prints the step at which the lowest energy occurred.
