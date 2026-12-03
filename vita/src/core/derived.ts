import { useMemo } from 'react'
import { bmr, goalKcal, stepLengthCm, tdee, waterGoalMl } from './calc'
import { useApp } from './store'

/** Values computed from profile + settings, with manual overrides winning over auto suggestions. */
export function useDerived() {
  const profile = useApp((s) => s.profile)
  const settings = useApp((s) => s.settings)
  return useMemo(() => {
    const autoStepLen = stepLengthCm(profile.sex, profile.heightCm)
    const stepLen = settings.stepLengthCm ?? autoStepLen
    const bmrKcal = bmr({ sex: profile.sex, kg: profile.weightKg, cm: profile.heightCm, age: profile.age })
    const tdeeKcal = tdee(bmrKcal, profile.activity)
    const goal = goalKcal(tdeeKcal, profile.goal, profile.goalPct ?? undefined)
    const autoWater = waterGoalMl(profile.weightKg)
    return {
      autoStepLen, stepLen, bmr: bmrKcal, tdee: tdeeKcal, goalKcal: goal,
      autoWater, waterGoal: settings.waterGoalMl ?? autoWater,
    }
  }, [profile, settings.stepLengthCm, settings.waterGoalMl])
}
