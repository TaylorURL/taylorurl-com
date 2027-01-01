import { expect as check } from '../../../harness/CheckRunnerService.js'
import { TRACKER } from '../TrackerTagUtility.js'

check(
  /\sdata-tracker[\s>]/.test(TRACKER[0]),
  'the tracker tag no longer carries `data-tracker`, so the reporter files its first failure ' +
    'from the resource branch and the recovery below never gets to decide anything'
)
check(
  /onerror="__trackerLost\(this\)"/.test(TRACKER[0]),
  'the tracker tag no longer hands its failure to `__trackerLost`, so nothing asks a second time ' +
    'and every reader behind a proxy or a filter list stays unmeasured'
)
