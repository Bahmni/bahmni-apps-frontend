import { lazy } from 'react';
import { WidgetConfig } from './model';

export const builtInWidgets: WidgetConfig[] = [
  {
    type: 'allergies',
    component: lazy(() => import('../allergies/AllergiesTable')),
  },
  {
    type: 'appointments',
    component: lazy(() => import('../appointments/AppointmentsTable')),
  },
  {
    type: 'conditions',
    component: lazy(() => import('../conditions/ConditionsTable')),
  },
  {
    type: 'diagnoses',
    component: lazy(() => import('../diagnoses/DiagnosesTable')),
  },
  {
    type: 'patientDocuments',
    component: lazy(() => import('../documents/DocumentsTable')),
  },
  {
    type: 'flowSheet',
    component: lazy(() => import('../vitalFlowSheet/VitalFlowSheet')),
  },
  {
    type: 'forms',
    component: lazy(() => import('../forms/FormsTable')),
  },
  {
    type: 'labOrders',
    component: lazy(() => import('../labinvestigation/LabInvestigationTable')),
  },
  {
    type: 'disposition',
    component: lazy(() => import('../disposition/DispositionTable')),
  },
  {
    type: 'observations',
    component: lazy(() => import('../observations/Observations')),
  },
  {
    type: 'ordersControl',
    component: lazy(
      () => import('../genericServiceRequest/GenericServiceRequestTable'),
    ),
  },
  {
    type: 'pacsOrders',
    component: lazy(
      () => import('../radiologyInvestigation/RadiologyInvestigationTable'),
    ),
  },
  {
    type: 'programs',
    component: lazy(() => import('../patientPrograms/PatientProgramsTable')),
  },
  {
    type: 'treatment',
    component: lazy(() => import('../medications/MedicationsTable')),
  },
  {
    type: 'immunizationHistory',
    component: lazy(() => import('../immunizationHistory/ImmunizationHistory')),
  },
  {
    type: 'tasksControl',
    component: lazy(() => import('../tasks/TaskList')),
  },
  {
    type: 'charts',
    component: lazy(() => import('../charts')),
  },
  {
    type: 'visits',
    component: lazy(() => import('../visits/VisitsTable')),
  },
];
