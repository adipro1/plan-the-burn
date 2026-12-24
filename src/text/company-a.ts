import { jobClients, jobMissions, newBetClients, newBets, newRefusals } from './jobs.ts';
import { betClients, betMissions, crewRefusals } from './crew.ts';

/** Texts for the land, the money and the contracts of the agency. */
export const companyTextA = {
  refusals: {
    ...crewRefusals,
    ...newRefusals,
    'chapter-not-open': 'This belongs to a later chapter.',
    'plot-not-yours': 'This land is not yours yet.',
    'plot-taken': 'There is already a building here.',
    'not-enough-money': 'You do not have enough money for this.',
    'no-such-building': 'This building is gone.',
    'builders-at-work': 'Builders are already working here.',
    'highest-level': 'This building cannot get any bigger.',
    'no-more-land': 'All the land around you is already yours.',
    'neighbour-waits': 'Your neighbour wants to see a little more from you first.',
    'more-wins': 'The builders want to see two good flights before they build bigger.',
    'no-skips': 'No skips left. Your next flight brings one back.',
    'office-in-use': 'Your people would have nowhere to work.',
    'hall-in-use': 'A spacecraft still needs this hall.',
    'lab-in-use': 'A research project still needs this lab.',
    'tests-in-use': 'A spacecraft is being tested here.',
    'warehouse-in-use': 'Your parts would have nowhere to go. Sell or use some first.',
    'control-in-use': 'A flight is still being directed from here.',
    'offer-gone': 'This offer is no longer open.',
    'technology-missing': 'You need to finish some research before you can take this job.',
    'too-many-contracts': 'Three jobs at a time are the most. Finish one first.',
    'rescue-not-possible': 'This way out is no longer possible.',
  },
  notices: {
    'building-ready': 'The builders are done. Your new space is open.',
    'satellite-retired': 'One of your satellites has stopped working after a long life.',
    'money-gone': 'The money has run out. Choose how to get the agency going again.',
    'new-offer': 'A new job is on the table.',
    'deadline-missed': 'A deadline has passed. The job can still be done, but it pays less now.',
    'milestone-reached': 'All three satellites are working. You can see the whole Earth now.',
  },
  buildings: {
    office: { name: 'Office', text: 'Room for your people.' },
    hall: { name: 'Assembly hall', text: 'Its size limits how heavy a spacecraft can be.' },
    lab: { name: 'Research lab', text: 'Better parts, and with them better jobs.' },
    tests: { name: 'Test centre', text: 'Finds hidden faults before the launch does.' },
    warehouse: { name: 'Warehouse', text: 'Keeps spare parts for later.' },
    control: { name: 'Mission control', text: 'Lets you fly several missions at the same time.' },
    station: { name: 'Ground station', text: 'Your own antenna for data from space.' },
    pad: { name: 'Launch pad', text: 'For launches with your own rocket.' },
  },
  missions: {
    ...betMissions,
    ...newBets,
    ...jobMissions,
    'university-radio': {
      name: 'University radio',
      text: 'Students want to hear their own satellite call from space.',
    },
    'weather-camera': {
      name: 'Weather camera',
      text: 'Photograph the clouds, so that storms are seen earlier.',
    },
    'ship-tracking': {
      name: 'Ship tracking',
      text: 'Listen for ships far from the coast and pass on where they are.',
    },
    'space-junk': {
      name: 'Removing space junk',
      text: 'Catch a dead satellite and pull it down, so that it burns up safely.',
    },
    'earth-photos': {
      name: 'The whole Earth',
      text: 'Three satellites for three places: the day side, the poles and the night side.',
    },
    'rescue-job': {
      name: 'Rush job',
      text: 'A simple radio satellite. The money comes now, but there is little left at the end.',
    },
  },
  /** Small contracts are named after their building blocks, as in `small-photo-high`. */
  smallJobs: {
    message: { name: 'Radio relay', text: 'Pass on short radio messages.' },
    experiment: {
      name: 'Experiment flight',
      text: 'Give an experiment a place on board. It needs a lot of power, day and night.',
    },
    load: {
      name: 'Heavy load',
      text: 'Carry 112 kg of equipment into orbit. That leaves little weight for the rest.',
    },
    photo: { name: 'Photo job', text: 'Take pictures of the ground.' },
    signal: { name: 'Listening job', text: 'Collect signals from devices on the ground.' },
  },
  smallOrbits: {
    low: '450 km up',
    middle: '600 km up',
    high: '1000 km up, so it needs an engine',
  },
  clients: {
    ...betClients,
    ...newBetClients,
    ...jobClients,
    university: 'The university',
    'weather-service': 'The weather service',
    'harbour-office': 'The harbour office',
    'orbit-watch': 'Orbit Watch',
    'earth-atlas': 'The Earth Atlas project',
    'freight-broker': 'A freight broker',
    school: 'A school',
    'radio-club': 'A radio club',
    'farm-union': 'The farmers’ union',
    'mountain-rescue': 'Mountain rescue',
    'shipping-line': 'A shipping line',
  },
  rescue: {
    sell: { name: 'Sell a building', text: 'You get half of what it cost.' },
    'let-go': {
      name: 'Let people go',
      text: 'Costs fall from now on, and the bank waits until the end of the month.',
    },
    contract: {
      name: 'Take a rush job',
      text: 'Money at once, but a strict deadline and little pay at the end.',
    },
  },
} as const;
