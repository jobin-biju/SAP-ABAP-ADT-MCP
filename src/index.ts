import express, { Request, Response } from 'express';
import cors from 'cors';
import { config } from 'dotenv';
import { McpError, ErrorCode } from "@modelcontextprotocol/sdk/types.js";
import { ADTClient, session_types } from "abap-adt-api";
import path from 'path';
import { AuthHandlers } from './handlers/AuthHandlers.js';
import { TransportHandlers } from './handlers/TransportHandlers.js';
import { ObjectHandlers } from './handlers/ObjectHandlers.js';
import { ClassHandlers } from './handlers/ClassHandlers.js';
import { CodeAnalysisHandlers } from './handlers/CodeAnalysisHandlers.js';
import { ObjectLockHandlers } from './handlers/ObjectLockHandlers.js';
import { ObjectSourceHandlers } from './handlers/ObjectSourceHandlers.js';
import { ObjectDeletionHandlers } from './handlers/ObjectDeletionHandlers.js';
import { ObjectManagementHandlers } from './handlers/ObjectManagementHandlers.js';
import { ObjectRegistrationHandlers } from './handlers/ObjectRegistrationHandlers.js';
import { NodeHandlers } from './handlers/NodeHandlers.js';
import { DiscoveryHandlers } from './handlers/DiscoveryHandlers.js';
import { UnitTestHandlers } from './handlers/UnitTestHandlers.js';
import { PrettyPrinterHandlers } from './handlers/PrettyPrinterHandlers.js';
import { GitHandlers } from './handlers/GitHandlers.js';
import { DdicHandlers } from './handlers/DdicHandlers.js';
import { ServiceBindingHandlers } from './handlers/ServiceBindingHandlers.js';
import { QueryHandlers } from './handlers/QueryHandlers.js';
import { FeedHandlers } from './handlers/FeedHandlers.js';
import { DebugHandlers } from './handlers/DebugHandlers.js';
import { RenameHandlers } from './handlers/RenameHandlers.js';
import { AtcHandlers } from './handlers/AtcHandlers.js';
import { TraceHandlers } from './handlers/TraceHandlers.js';
import { RefactorHandlers } from './handlers/RefactorHandlers.js';
import { RevisionHandlers } from './handlers/RevisionHandlers.js';

config({ path: path.resolve(process.cwd(), '.env') });

const app = express();

app.use(cors());
app.use(express.json());

const missingVars = ['SAP_URL', 'SAP_USER', 'SAP_PASSWORD'].filter(v => !process.env[v]);
if (missingVars.length > 0) {
  console.error(`Missing required environment variables: ${missingVars.join(', ')}`);
  process.exit(1);
}

const adtClient = new ADTClient(
  process.env.SAP_URL as string,
  process.env.SAP_USER as string,
  process.env.SAP_PASSWORD as string,
  process.env.SAP_CLIENT as string,
  process.env.SAP_LANGUAGE as string
);
adtClient.stateful = session_types.stateful;

// Initialize handlers
const authHandlers = new AuthHandlers(adtClient);
const transportHandlers = new TransportHandlers(adtClient);
const objectHandlers = new ObjectHandlers(adtClient);
const classHandlers = new ClassHandlers(adtClient);
const codeAnalysisHandlers = new CodeAnalysisHandlers(adtClient);
const objectLockHandlers = new ObjectLockHandlers(adtClient);
const objectSourceHandlers = new ObjectSourceHandlers(adtClient);
const objectDeletionHandlers = new ObjectDeletionHandlers(adtClient);
const objectManagementHandlers = new ObjectManagementHandlers(adtClient);
const objectRegistrationHandlers = new ObjectRegistrationHandlers(adtClient);
const nodeHandlers = new NodeHandlers(adtClient);
const discoveryHandlers = new DiscoveryHandlers(adtClient);
const unitTestHandlers = new UnitTestHandlers(adtClient);
const prettyPrinterHandlers = new PrettyPrinterHandlers(adtClient);
const gitHandlers = new GitHandlers(adtClient);
const ddicHandlers = new DdicHandlers(adtClient);
const serviceBindingHandlers = new ServiceBindingHandlers(adtClient);
const queryHandlers = new QueryHandlers(adtClient);
const feedHandlers = new FeedHandlers(adtClient);
const debugHandlers = new DebugHandlers(adtClient);
const renameHandlers = new RenameHandlers(adtClient);
const atcHandlers = new AtcHandlers(adtClient);
const traceHandlers = new TraceHandlers(adtClient);
const refactorHandlers = new RefactorHandlers(adtClient);
const revisionHandlers = new RevisionHandlers(adtClient);

function serializeResult(result: any) {
  // Try mapping the result directly without wrapping in an MCP block 
  // if you want to use it easily in the frontend. Or keep the original format.
  // We'll strip the MCP `content[0].text` wrapper so the React frontend gets raw JSON
  if (result?.content?.[0] && result.content[0].type === 'text') {
    try {
      return JSON.parse(result.content[0].text);
    } catch (e) {
      return result.content[0].text;
    }
  }
  return result;
}

function handleError(error: unknown) {
  let e = error;
  if (!(e instanceof Error)) {
    e = new Error(String(e));
  }
  if (e instanceof McpError) {
    return {
      error: e.message,
      code: e.code,
      isError: true
    };
  }
  return {
    error: (e as any).message || 'Internal server error',
    code: ErrorCode.InternalError,
    isError: true
  };
}

// GET: health check
app.get('/api/abap/health', (_req: Request, res: Response) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// GET: list all available tools and their schemas
app.get('/api/abap/tools', (_req: Request, res: Response) => {
  const allHandlers = [
    authHandlers, transportHandlers, objectHandlers, classHandlers,
    codeAnalysisHandlers, objectLockHandlers, objectSourceHandlers,
    objectDeletionHandlers, objectManagementHandlers, objectRegistrationHandlers,
    nodeHandlers, discoveryHandlers, unitTestHandlers, prettyPrinterHandlers,
    gitHandlers, ddicHandlers, serviceBindingHandlers, queryHandlers,
    feedHandlers, debugHandlers, renameHandlers, atcHandlers,
    traceHandlers, refactorHandlers, revisionHandlers,
  ];
  const tools = allHandlers.flatMap(h => h.getTools());
  res.json({ tools });
});

// Map the tool execution logic to an API route
app.post('/api/abap/:toolName', async (req: Request, res: Response): Promise<void> => {
  const toolName = req.params.toolName;
  const args = req.body || {};

  try {
    let result: any;
    switch (toolName) {
      case 'login':
      case 'logout':
      case 'dropSession':
        result = await authHandlers.handle(toolName, args);
        break;
      case 'transportInfo':
      case 'createTransport':
      case 'hasTransportConfig':
      case 'transportConfigurations':
      case 'getTransportConfiguration':
      case 'setTransportsConfig':
      case 'createTransportsConfig':
      case 'userTransports':
      case 'transportsByConfig':
      case 'transportDelete':
      case 'transportRelease':
      case 'transportSetOwner':
      case 'transportAddUser':
      case 'systemUsers':
      case 'transportReference':
        result = await transportHandlers.handle(toolName, args);
        break;
      case 'lock':
      case 'unLock':
        result = await objectLockHandlers.handle(toolName, args);
        break;
      case 'objectStructure':
      case 'searchObject':
      case 'findObjectPath':
      case 'objectTypes':
      case 'reentranceTicket':
        result = await objectHandlers.handle(toolName, args);
        break;
      case 'classIncludes':
      case 'classComponents':
        result = await classHandlers.handle(toolName, args);
        break;
      case 'syntaxCheckCode':
      case 'syntaxCheckCdsUrl':
      case 'codeCompletion':
      case 'findDefinition':
      case 'usageReferences':
      case 'syntaxCheckTypes':
      case 'codeCompletionFull':
      case 'runClass':
      case 'codeCompletionElement':
      case 'usageReferenceSnippets':
      case 'fixProposals':
      case 'fixEdits':
      case 'fragmentMappings':
      case 'abapDocumentation':
        result = await codeAnalysisHandlers.handle(toolName, args);
        break;
      case 'getObjectSource':
      case 'setObjectSource':
        result = await objectSourceHandlers.handle(toolName, args);
        break;
      case 'deleteObject':
        result = await objectDeletionHandlers.handle(toolName, args);
        break;
      case 'activateObjects':
      case 'activateByName':
      case 'inactiveObjects':
        result = await objectManagementHandlers.handle(toolName, args);
        break;
      case 'objectRegistrationInfo':
      case 'validateNewObject':
      case 'createObject':
        result = await objectRegistrationHandlers.handle(toolName, args);
        break;
      case 'nodeContents':
      case 'mainPrograms':
        result = await nodeHandlers.handle(toolName, args);
        break;
      case 'featureDetails':
      case 'collectionFeatureDetails':
      case 'findCollectionByUrl':
      case 'loadTypes':
      case 'adtDiscovery':
      case 'adtCoreDiscovery':
      case 'adtCompatibiliyGraph':
        result = await discoveryHandlers.handle(toolName, args);
        break;
      case 'unitTestRun':
      case 'unitTestEvaluation':
      case 'unitTestOccurrenceMarkers':
      case 'createTestInclude':
        result = await unitTestHandlers.handle(toolName, args);
        break;
      case 'prettyPrinterSetting':
      case 'setPrettyPrinterSetting':
      case 'prettyPrinter':
        result = await prettyPrinterHandlers.handle(toolName, args);
        break;
      case 'gitRepos':
      case 'gitExternalRepoInfo':
      case 'gitCreateRepo':
      case 'gitPullRepo':
      case 'gitUnlinkRepo':
      case 'stageRepo':
      case 'pushRepo':
      case 'checkRepo':
      case 'remoteRepoInfo':
      case 'switchRepoBranch':
        result = await gitHandlers.handle(toolName, args);
        break;
      case 'annotationDefinitions':
      case 'ddicElement':
      case 'ddicRepositoryAccess':
      case 'packageSearchHelp':
        result = await ddicHandlers.handle(toolName, args);
        break;
      case 'publishServiceBinding':
      case 'unPublishServiceBinding':
      case 'bindingDetails':
        result = await serviceBindingHandlers.handle(toolName, args);
        break;
      case 'tableContents':
      case 'runQuery':
        result = await queryHandlers.handle(toolName, args);
        break;
      case 'feeds':
      case 'dumps':
        result = await feedHandlers.handle(toolName, args);
        break;
      case 'debuggerListeners':
      case 'debuggerListen':
      case 'debuggerDeleteListener':
      case 'debuggerSetBreakpoints':
      case 'debuggerDeleteBreakpoints':
      case 'debuggerAttach':
      case 'debuggerSaveSettings':
      case 'debuggerStackTrace':
      case 'debuggerVariables':
      case 'debuggerChildVariables':
      case 'debuggerStep':
      case 'debuggerGoToStack':
      case 'debuggerSetVariableValue':
        result = await debugHandlers.handle(toolName, args);
        break;
      case 'renameEvaluate':
      case 'renamePreview':
      case 'renameExecute':
        result = await renameHandlers.handle(toolName, args);
        break;
      case 'atcCustomizing':
      case 'atcCheckVariant':
      case 'createAtcRun':
      case 'atcWorklists':
      case 'atcUsers':
      case 'atcExemptProposal':
      case 'atcRequestExemption':
      case 'isProposalMessage':
      case 'atcContactUri':
      case 'atcChangeContact':
        result = await atcHandlers.handle(toolName, args);
        break;
      case 'tracesList':
      case 'tracesListRequests':
      case 'tracesHitList':
      case 'tracesDbAccess':
      case 'tracesStatements':
      case 'tracesSetParameters':
      case 'tracesCreateConfiguration':
      case 'tracesDeleteConfiguration':
      case 'tracesDelete':
        result = await traceHandlers.handle(toolName, args);
        break;
      case 'extractMethodEvaluate':
      case 'extractMethodPreview':
      case 'extractMethodExecute':
        result = await refactorHandlers.handle(toolName, args);
        break;
      case 'revisions':
        result = await revisionHandlers.handle(toolName, args);
        break;
      case 'healthcheck':
        result = { status: 'healthy', timestamp: new Date().toISOString() };
        break;
      default:
        res.status(404).json({ error: `Unknown tool/endpoint: ${toolName}` });
        return;
    }

    const output = serializeResult(result);
    // Express 5.x allows returning the direct object or string 
    res.json(output);

  } catch (error) {
    const errorBody = handleError(error);
    res.status(500).json(errorBody);
  }
});

const PORT = process.env.PORT || 3001;

async function startServer() {
  try {
    console.log('Connecting to SAP ADT...');
    await adtClient.login();
    console.log('Successfully connected to SAP ADT!');

    // Keep-alive: refresh SAP ADT session every 20 minutes to prevent CSRF token expiry
    setInterval(async () => {
      try {
        await adtClient.login();
        console.log('🔄 SAP ADT session refreshed (keep-alive).');
      } catch (err: any) {
        console.warn('⚠️ SAP ADT keep-alive refresh failed:', err.message);
      }
    }, 20 * 60 * 1000); // every 20 minutes

  } catch (err) {
    console.error('Failed to log in to SAP ADT:', err);
  }

  app.listen(PORT, () => {
    console.log(`ABAP ADT backend server running on http://localhost:${PORT}`);
  });
}

startServer();
