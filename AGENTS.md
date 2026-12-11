# Angular conventions

- Follow the [Angular coding style guide](https://angular.dev/style-guide) for Angular 22.
- Organize Angular code by feature. Keep standalone components small and colocate their TypeScript, HTML, and styles.
- Give each interface its own file in the feature that owns it. Keep API contracts outside component classes.
- Keep components focused on presentation and interaction. Put shared feature state and data loading in services. Use signal inputs and outputs for component contracts.
