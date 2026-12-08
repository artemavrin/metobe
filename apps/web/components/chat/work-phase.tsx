"use client";

import type { WorkPhase } from "@metobe/contracts/chat";
import { createContext, useContext } from "react";

// What the answer being written waits for between its steps, as the server says it (`data-phase`): the data protection
// masking the call, or the model. «model» until the server says otherwise — a chat without protection never does.

const Phase = createContext<WorkPhase>("model");
export const WorkPhaseProvider = Phase.Provider;

export const useWorkPhase = () => useContext(Phase);
