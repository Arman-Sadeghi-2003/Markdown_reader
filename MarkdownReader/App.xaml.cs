using System.Text;
using System.Windows;

namespace MarkdownReader
{
	/// <summary>
	/// Interaction logic for App.xaml
	/// </summary>
	public partial class App : Application
	{
		protected override void OnStartup(StartupEventArgs e)
		{
			base.OnStartup(e);

			// Makes legacy code pages (Windows-1256 and friends) available to
			// Encoding.GetEncoding — .NET ships only Unicode and Latin-1 by default.
			Encoding.RegisterProvider(CodePagesEncodingProvider.Instance);

			// Keep an association the user already agreed to pointing at this build.
			// Never claim the file type without being asked — see docs/issue-bug.md #19.
			Task.Run(FileAssociation.RefreshIfConsented);

			var window = new MainWindow();
			window.Show();

			// Ask once, after the window is up so the prompt has an owner
			if (FileAssociation.GetConsent() is null)
				window.ContentRendered += OnFirstRender;

			void OnFirstRender(object? sender, EventArgs args)
			{
				window.ContentRendered -= OnFirstRender;
				AskAboutFileAssociation(window);
			}

			// If launched by double-clicking a .md file, the path is in args[0].
			// OpenFile parks the request until the WebView is ready, so no waiting here.
			if (e.Args.Length > 0 && !string.IsNullOrEmpty(e.Args[0]))
				window.OpenFile(e.Args[0]);
		}

		/// <summary>
		/// Asks once whether to become the handler for .md files, and records the
		/// answer so the question is never repeated. Declining is remembered too.
		/// </summary>
		private static void AskAboutFileAssociation(Window owner)
		{
			var answer = MessageBox.Show(
				owner,
				"Open .md files with Markdown Reader?\n\n" +
				"You can change this later in Windows Settings, under " +
				"“Default apps → Choose defaults by file type”.",
				"Markdown Reader",
				MessageBoxButton.YesNo,
				MessageBoxImage.Question);

			var granted = answer == MessageBoxResult.Yes;
			FileAssociation.SetConsent(granted);

			if (granted)
				Task.Run(FileAssociation.Register);
		}
	}

}
