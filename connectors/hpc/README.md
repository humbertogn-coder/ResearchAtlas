# connectors/hpc (planned, phase 4)

Adapters that read job status from existing schedulers will live here. Nothing
is implemented yet and this repository makes no connection to any cluster.

The first adapters will be a simulator and a manual JSON import. A live,
read-only adapter is only built after the site that operates the cluster has
approved it. No adapter will submit, restart or cancel jobs, run shell
commands, or store personal credentials.
