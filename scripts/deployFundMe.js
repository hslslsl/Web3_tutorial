//import ether.js
//create main function
//execute main function

const {ethers} = require("hardhat")

//async异步
async function main(){
  //create factory
  const fundMeFactory = await ethers.getContractFactory("FundMe")//await关键字：必须执行完这条代码后才会执行下面的代码
  console.log("contract deploying")
  //deploy contract from factory
  const fundMe = await fundMeFactory.deploy(300)
  await fundMe.waitForDeployment()
  console.log("contract has been deployed successfully, contract address is"+ fundMe.target);

  //verify fundme
  if(hre.network.config.chainId == 11155111 && process.env.ETHERSCAN_API_KEY){
    console.log("Waiting for 5 confirmations")
    await fundMe.deploymentTransaction().wait(5)
    await verifyFundMe(fundMe.target,[300])
  }else{
    console.log("verification skipped...")
  }

  //init 2 accounts
  const [firstAccount, secondAccount] = await ethers.getSigners();//getSigners()可以获取配置在hardhat.config.js中的账户
  
  //fund contract with first account
  const fundTx = await fundMe.fund({value: ethers.parseEther("0.5")})
  await fundTx.wait()
  
  //check balance of contract
  const balanceOfContract = await ethers.provider.getBalance(fundMe.target)
  console.log(`Balance of the contract is ${balanceOfContract}`);
  
  //fund contract with second account
  //想用第二个账户secondAccount则必须写connect(secondAccount)，否则默认为firstAccount
  const fundTxWithSecondAAccount = await fundMe.connect(secondAccount).fund({value: ethers.parseEther("0.5")})
  await fundTxWithSecondAAccount.wait()

  //check balance of contract
  const balanceOfContractAfterSecondFund = await ethers.provider.getBalance(fundMe.target)
  console.log(`Balance of the contract is ${balanceOfContractAfterSecondFund}`);

  //check mapping fundersToAmount
  const firstAccountbalanceInFundMe = await fundMe.fundersToAmount(firstAccount.address)
  const secondAccountbalanceInFundMe = await fundMe.fundersToAmount(secondAccount.address)
  console.log(`Balance of first account ${firstAccount.address} is ${firstAccountbalanceInFundMe}`);
  console.log(`Balance of second account ${secondAccount.address} is ${secondAccountbalanceInFundMe}`);
}

async function verifyFundMe(fundMeAddr, args){
    //hre运行时环境
    await hre.run("verify:verify", {
      address: fundMeAddr,
      constructorArguments: args,
    });
}



main().then().catch((error) => {
    console.error(error)
    process.exit(1)
})