import { useEffect, useRef, useState } from 'react';

// Two-tap confirmation without window.confirm: the first tap arms the action for `ms`,
// a second tap inside that window runs it. Disarms itself afterwards.
export default function useConfirmTap(onConfirm, ms = 3000) {
  const [armed, setArmed] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  function tap() {
    if (armed) {
      clearTimeout(timer.current);
      setArmed(false);
      onConfirm();
      return;
    }
    setArmed(true);
    timer.current = setTimeout(() => setArmed(false), ms);
  }
  return { armed, tap };
}
