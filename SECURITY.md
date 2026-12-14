# Security policy

## Supported versions

Only the current maintenance baseline (v1.2.7D) receives security fixes.

## Reporting a problem

Please do not post credentials, signing material, student data, or exploit
details in a public issue. Open a GitHub issue titled "Security report"
with a short description of the affected area and how to reach you, and the
maintainer will follow up for details. If GitHub private vulnerability
reporting is enabled on this repository, prefer that channel.

Areas that matter most here: login/session handling, audio-pack loading,
cleartext network fallbacks, and anything that could expose learner data
on shared classroom tablets.
